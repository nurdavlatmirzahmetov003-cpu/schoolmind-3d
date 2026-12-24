"""SchoolMind v12.0 — Unified Smart School (Uno #1) + Smart Garage (Uno #2) + QR/ЭЦҚ Smart Classroom + AYU Gemini AI Server.

Run locally:
    py -m pip install -r requirements.txt
    py setup_key.py
    py app.py
Open in browser:
    http://127.0.0.1:5000
"""
from __future__ import annotations

import base64
import csv
import functools
import io
import json
import os
import pathlib
import re
import secrets
import sys
import threading
import time
from typing import Any, Callable, Optional
from urllib.parse import urlsplit

import qrcode
import qrcode.image.svg
from dotenv import load_dotenv
from flask import (
    Flask,
    Response,
    abort,
    jsonify,
    redirect,
    request,
    render_template,
    send_file,
    send_from_directory,
    session,
)

from backend.ai_service import (
    SUPPORTED_VOICES,
    AyuGeminiService,
)
from backend.cafeteria_queue import CafeteriaQueue, TURN_SECONDS
from backend.camera_cards import CameraCards, ROLES as CAMERA_CARD_ROLES
from backend.classroom_bridge import ClassroomBridge, PARENT_LOGINS, STAFF_ACCOUNTS, STUDENT_LOGINS
from backend.database import SchoolMindDB
from backend.dual_board_manager import DualArduinoCoordinator
from backend.hardware_garage import SmartGarageController
from backend.hardware_school import SmartSchoolController
from backend.legacy_garage import LegacyGarage
from backend.presentation_jokes import PRESENTATION_LABEL_LINES, PRESENTATION_VOICE_LINES
from backend.timed_devices import DEVICES, TimedDeviceRunner, make_rule, parse_timed_rule
from backend.voice_control import valid_microphone_wav, validate_intent

try:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
except Exception:
    pass

ROOT_DIR = pathlib.Path(__file__).resolve().parent
INSTANCE_DIR = ROOT_DIR / "instance"
FACES_DIR = INSTANCE_DIR / "faces"
TTS_CACHE_DIR = INSTANCE_DIR / "tts_cache"
INSTANCE_DIR.mkdir(parents=True, exist_ok=True)

load_dotenv(dotenv_path=ROOT_DIR / ".env", override=False)

app = Flask(__name__, static_folder=None)
app.secret_key = os.environ.get("SCHOOLMIND_SECRET_KEY") or __import__("secrets").token_hex(32)
app.config["MAX_CONTENT_LENGTH"] = 40 * 1024 * 1024
PHONE_ORIGIN = os.environ.get("SCHOOLMIND_PHONE_ORIGIN", "").strip().rstrip("/")
SITE_ORIGIN = os.environ.get("SCHOOLMIND_SITE_URL", "").strip().rstrip("/")


@app.before_request
def _limit_phone_listener() -> None:
    if PHONE_ORIGIN and request.host == PHONE_ORIGIN.split("://", 1)[-1]:
        if request.path != "/student":
            abort(404)
    elif (PHONE_ORIGIN or SITE_ORIGIN) and request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
        abort(404)

db = SchoolMindDB(INSTANCE_DIR / "schoolmind.db")
legacy_garage = LegacyGarage()
cafeteria_queue = CafeteriaQueue()
camera_cards = CameraCards(INSTANCE_DIR / 'camera_card.key')


def _gemini_tts_enabled() -> bool:
    return db.get_settings().get("gemini_tts_enabled", "false").lower() == "true"


ai_service = AyuGeminiService(ROOT_DIR, TTS_CACHE_DIR, tts_allowed=_gemini_tts_enabled)

_voice_event_lock = threading.Lock()
_school_camera_lock = threading.Lock()
_school_vehicle_seen_at = 0.0
_latest_voice_event: dict[str, Any] = {
    "seq": 0,
    "text": None,
    "audio_url": None,
    "source": None,
    "siren_kind": None,
    "alert_banner": None,
    "ts": None,
}


def _current_voice() -> str:
    v = db.get_settings().get("tts_voice", "Leda")
    return v if v in SUPPORTED_VOICES else "Leda"


def _auto_voice_enabled() -> bool:
    return _gemini_tts_enabled() and db.get_settings().get("auto_voice_events", "false").lower() == "true"


def _queue_dynamic_spoken_event(
    event_kind: str,
    payload: dict[str, Any],
    fallback_text: str,
    siren_kind: Optional[str] = None,
    alert_banner: Optional[dict[str, str]] = None,
    use_dynamic_llm: bool = True,
) -> None:
    """Compose fresh emotional Kazakh narration via `gemini-3.5-flash-lite` + synthesize WAV via `gemini-3.8-flash-tts`."""
    if not fallback_text:
        return
    if not _auto_voice_enabled():
        if alert_banner:
            with _voice_event_lock:
                _latest_voice_event["seq"] += 1
                _latest_voice_event.update(
                    text=None, audio_url=None, voice=None, source=event_kind,
                    siren_kind=None, alert_banner=alert_banner, tts_error=None,
                    ts=time.strftime("%H:%M:%S"),
                )
        return

    def _worker() -> None:
        voice = _current_voice()
        spoken = (
            ai_service.compose_dynamic_event_speech(event_kind, payload, fallback_text)
            if use_dynamic_llm
            else fallback_text
        )
        audio_url = None
        ok, wav_path, err_msg = ai_service.synthesize_tts(spoken, voice=voice)
        if ok and wav_path is not None:
            audio_url = f"/api/ai/tts-stream/{wav_path.name}"
        with _voice_event_lock:
            _latest_voice_event["seq"] += 1
            _latest_voice_event.update(
                {
                    "text": spoken,
                    "audio_url": audio_url,
                    "voice": voice,
                    "source": event_kind,
                    "siren_kind": siren_kind,
                    "alert_banner": alert_banner,
                    "tts_error": None if ok else err_msg,
                    "ts": time.strftime("%H:%M:%S"),
                }
            )

    threading.Thread(target=_worker, daemon=True).start()


# ---------------- Hardware Event Callbacks (Every Change & Consequence Narrated!) ----------------

def _on_school_event(event_type: str, payload: dict[str, Any]) -> None:
    if event_type == "school_connected":
        port = payload.get("port")
        db.add_log("Smart School (Uno #1)", event_type, f"COM порт қосылды: {port}", "9600 baud", "success")
        _queue_dynamic_spoken_event(
            "school_connected",
            payload,
            f"Тамаша жаңалық! Мектептің негізгі Ардуино Уно платасы {port} порты арқылы тірі жүйеге қосылды, барлық датчиктер бақылауда!",
        )

    elif event_type == "rfid_scan":
        role_code = payload.get("role_code") or "student"
        role_count = int(payload.get("role_count") or 1)
        counts = payload.get("counts") or {}
        uid = payload.get("uid") or ""
        granted = bool(payload.get("granted"))
        source = "Камера QR" if payload.get("source") == "camera_qr" else "RFID"

        if granted:
            if role_code == "teacher":
                title = f"👨‍🏫 Мұғалім кірді (#{role_count} мұғалім · Мектепте барлығы: {counts.get('total', role_count)})"
                fallback = (
                    f"Қош келдіңіз, құрметті ұстаз! Хал-жағдайыңыз қалай? "
                    f"Бүгін мектепте қазір {counts.get('teachers', role_count)} мұғалім және {counts.get('students', 0)} оқушы бар, дәрісіңіз сәтті өтсін!"
                )
            elif role_code == "parent":
                title = f"👨‍👩‍👧 Ата-ана кірді (#{role_count} ата-ана · Мектепте барлығы: {counts.get('total', role_count)})"
                fallback = (
                    f"Қош келдіңіз, қадірлі ата-ана! Көңіл-күйіңіз жақсы ма? "
                    f"Мектепте қазір {counts.get('parents', role_count)} ата-ана тіркелді, балаңызға хабарлама жіберілді, күніңіз қуанышты өтсін!"
                )
            else:
                title = f"🎒 Оқушы кірді (#{role_count} оқушы · Мектепте барлығы: {counts.get('total', role_count)})"
                fallback = (
                    f"Алақай, қош келдің, жас дос! Сен бүгін мектепке кірген {role_count}-ші оқушысың! "
                    f"Көңіл-күйің қалай? Сабағыңа зор сәттілік пен кілең бестік баға тілеймін!"
                )
            db.add_log(f"Smart School · {source}", f"rfid_{role_code}", title, f"UID: {uid}", "success")
            _queue_dynamic_spoken_event(
                f"rfid_welcome_{role_code}",
                payload,
                fallback,
                alert_banner={"level": "ok", "title": title, "detail": f"Карта UID: {uid}"},
            )
        else:
            db.add_log(
                "Smart School · Қауіпсіздік",
                "rfid_denied",
                f"🚨 Бөгде RFID карта анықталды: {uid}",
                "Кіруге тыйым салынды!",
                "warning",
            )
            _queue_dynamic_spoken_event(
                "rfid_denied_security",
                payload,
                "Назар аударыңыз! Тіркелмеген бөгде карта анықталды. Мектеп қауіпсіздігін сақтау үшін турникет бұғатталды!",
                siren_kind="parktronic",
                alert_banner={"level": "danger", "title": f"🚨 БӨГДЕ КАРТА БҰҒАТТАЛДЫ ({uid})", "detail": "Мектеп базасында жоқ картамен өтуге тыйым салынды."},
            )

    elif event_type == "garden_pump_on":
        moist = payload.get("moisture")
        water_ml = payload.get("water_ml", 120)
        db.add_log(
            "Smart School · Гүлзар",
            event_type,
            f"🌱 Ылғал төмендеді ({moist}%) → 5V Сорғы қосылды",
            f"Құйылған су: {water_ml} мл",
            "warning",
        )
        _queue_dynamic_spoken_event(
            "soil_moisture_drop_consequence",
            payload,
            f"Ескерту! Гүлзар топырағының ылғалдылығы {moist} пайызға дейін төмендеп кетті. Өсімдіктер қурап қалмауы үшін 5 вольттық релені қосып, автоматты су сорғысымен суаруды бастадым!",
            alert_banner={
                "level": "warn",
                "title": f"🌱 ЕСКЕРТУ: Топырақ ылғалы төмендеді ({moist}% < 50%)",
                "detail": "Салдары: Өсімдік солып қалмауы үшін D4 релесі мен ақ мини-сорғы суаруды бастады.",
            },
        )

    elif event_type == "garden_moisture_ok":
        moist = payload.get("moisture", 68)
        db.add_log("Smart School · Гүлзар", event_type, f"🌱 Топырақ ылғалданды ({moist}%) → Сорғы өшірілді", "", "success")
        _queue_dynamic_spoken_event(
            "soil_moisture_restored",
            payload,
            f"Тамаша! Топырақ ылғалдылығы {moist} пайызға көтеріліп қалпына келді. Артық су ысырап болмауы үшін сорғыны автоматты түрде тоқтаттым.",
        )

    elif event_type == "classroom_noise":
        strike = int(payload.get("strike") or 1)
        db.add_log(
            "Smart School · Сынып Шуы",
            event_type,
            f"🚨 ШУ ДАБЫЛЫ (#{strike}-ескерту): Сыныпта дыбыс шектен асты!",
            "Қызыл LED D5 + Ескерту сиренасы қосылды",
            "warning",
        )
        _queue_dynamic_spoken_event(
            "classroom_high_noise_alarm",
            payload,
            f"Дабыл ескертуі! Оқушылар, тынышталыңыздар! Сыныпта шу деңгейі {strike}-ші рет шектен тыс көтеріліп кетті — қатты шу оқу зейінін төмендетеді, тыныштық сақтайық!",
            siren_kind="noise",
            alert_banner={
                "level": "danger",
                "title": f"🚨 ШУ ДАБЫЛЫ #{strike}: Оқушылар, тынышталыңыздар!",
                "detail": "Салдары: Шу деңгейі жоғарылағандықтан қызыл шам (D5) мен ескерту дабылы іске қосылды.",
            },
        )

    elif event_type == "light_dark_on":
        light_val = payload.get("light")
        db.add_log("Smart School · Эко-Жарық", event_type, f"💡 Қараңғы түсті (A0={light_val}) → D7 Шам қосылды", "", "info")
        _queue_dynamic_spoken_event(
            "ldr_darkness_lights_on",
            payload,
            f"Айнала қараңғылана бастады, жарық датчигі {light_val} мәнін көрсетті. Оқушылардың көру қабілетін қорғау үшін сынып пен аула шамдарын автоматты түрде жақтым!",
            alert_banner={
                "level": "info",
                "title": f"💡 ҚАРАҢҒЫ ТҮСТІ (LDR A0={light_val}) → Жарық қосылды",
                "detail": "Салдары: Оқушылардың көзі талмауы үшін D7 жарықдиоды мен мектеп шамдары іске қосылды.",
            },
        )

    elif event_type == "light_bright_off":
        eco = payload.get("eco_wh_saved", 15)
        db.add_log("Smart School · Эко-Жарық", event_type, "☀️ Табиғи жарық жеткілікті → D7 Шам өшірілді", f"Үнем: {eco} Вт·сағ", "success")
        _queue_dynamic_spoken_event(
            "ldr_daylight_energy_saved",
            payload,
            f"Бөлмеде табиғи күн жарығы жеткілікті болды. Электр энергиясын босқа шығындамау үшін шамдарды өшіріп, қуат үнемдеу режиміне өттім!",
        )

    elif event_type == "parking_collision_alert":
        dist = payload.get("distance")
        db.add_log("Smart School · Парктроник", event_type, f"⚠️ СОҚТЫҒЫСУ ҚАУПІ: Арақашықтық {dist} см!", "", "warning")
        _queue_dynamic_spoken_event(
            "parktronic_collision_danger",
            payload,
            f"Абайлаңыз, дереу тоқтаңыз! Көлік кедергіге небәрі {dist} сантиметр жақындап кетті — соқтығысуды болдырмау үшін парктроник дабылы қосылды!",
            siren_kind="parktronic",
            alert_banner={
                "level": "danger",
                "title": f"⚠️ ПАРКТРОНИК ДАБЫЛЫ: Кедергіге {dist} см қалды!",
                "detail": "Салдары: Соқтығысу қаупінің алдын алу үшін шұғыл тоқтау ескертуі берілді.",
            },
        )

    elif event_type == "school_gate_open":
        dist = payload.get("distance")
        db.add_log("Smart School · Парковка", event_type, f"🚧 Парковка шлагбаумы ашылды (90° · {dist} см)", "", "info")
        _queue_dynamic_spoken_event(
            "parking_radar_gate_open",
            payload,
            f"Ультрадыбыстық радар {dist} сантиметр жерден көлікті байқады. Көлік кедергісіз кіруі үшін шлагбаум сервосын тоқсан градусқа аштым!",
        )

    elif event_type == "lockdown_changed":
        active = bool(payload.get("active"))
        if active:
            garage_hw.set_gate(False, reason="Қауіпсіздік бұғаты")
            db.add_log("Қауіпсіздік Жүйесі", "lockdown_on", "🚨 «ӨТУГЕ БОЛМАЙДЫ» Қауіпсіздік бұғаты ҚОСЫЛДЫ!", payload.get("reason", ""), "warning")
            _queue_dynamic_spoken_event(
                "security_lockdown_on",
                payload,
                "Шұғыл қауіпсіздік дабылы! Өтуге болмайды режимі іске қосылды! Оқушыларды қорғау үшін мектеп шлагбаумы мен көлікжай қақпасы толық бұғатталды!",
                siren_kind="lockdown",
                alert_banner={
                    "level": "danger",
                    "title": "🚨 ӨТУГЕ БОЛМАЙДЫ · ҚАУІПСІЗДІК БҰҒАТЫ ҚОСЫЛДЫ!",
                    "detail": f"Себебі: {payload.get('reason')}. Барлық кіреберіс серволары жабылды.",
                },
            )
        else:
            db.add_log("Қауіпсіздік Жүйесі", "lockdown_off", "✅ Қауіпсіздік бұғаты алынды — қалыпты режим", "", "success")
            _queue_dynamic_spoken_event(
                "security_lockdown_off",
                payload,
                "Қауіпсіздік тексерісі аяқталды! Бұғаттау режимі алынып, мектеп қайтадан қалыпты, жайлы жұмыс тәртібіне оралды.",
            )

    elif event_type == "bell_changed":
        bmode = payload.get("bell_mode")
        if bmode == "lesson":
            db.add_log("Ақылды Қоңырау", "bell_lesson", "🔔 Қоңырау соғылды: САБАҚ БАСТАЛДЫ", "", "info")
            _queue_dynamic_spoken_event(
                "school_bell_lesson_start",
                payload,
                "Қоңырау соғылды, сабақ басталды! Сыртқы шлагбаумдар жабылып, сыныптағы тыныштық пен жарық бақылауы күшейтілді. Баршаңызға сәтті сабақ тілеймін!",
                siren_kind="bell",
            )
        else:
            db.add_log("Ақылды Қоңырау", "bell_break", "🎉 Қоңырау соғылды: ҮЗІЛІС УАҚЫТЫ", "", "success")
            _queue_dynamic_spoken_event(
                "school_bell_break_start",
                payload,
                "Алақай, қоңырау соғылып үзіліс басталды! Оқушылар, тынығып, асхана мен таза аулада сергіп қайтыңыздар!",
                siren_kind="bell",
            )

    elif event_type == "school_command":
        cmd = payload.get("command")
        cmd_map = {
            "SERVO_OPEN": ("Шлагбаум 90°-қа ашылды", "Команда қабылданды! Кіреберіс шлагбаумы тоқсан градусқа көтерілді, жол ашық!"),
            "SERVO_CLOSE": ("Шлагбаум 0°-қа жабылды", "Кіреберіс шлагбаумы нөл градусқа түсіріліп жабылды, мектеп аумағы қауіпсіз!"),
            "RELAY_ON": ("5V Суару релесі қосылды", "Суару релесі іске қосылды! Мини-сорғы гүлзарға тіршілік нәрін құйып жатыр."),
            "RELAY_OFF": ("5V Суару релесі өшірілді", "Суару релесі ажыратылып, сорғы тоқтатылды. Су қоры үнемделді!"),
        }
        if cmd in cmd_map:
            _, fb = cmd_map[cmd]
            _queue_dynamic_spoken_event(f"manual_cmd_{cmd.lower()}", payload, fb)


def _on_garage_event(event_type: str, payload: dict[str, Any]) -> None:
    if event_type == "garage_connected":
        port = payload.get("port")
        db.add_log("Ақылды көлікжай (Uno #2)", event_type, f"Гараж платасы қосылды: {port}", str(payload.get("protocol")), "success")
        _queue_dynamic_spoken_event(
            "garage_connected",
            payload,
            f"Ақылды көлікжайдың екінші Ардуино платасы {port} портына сәтті жалғанды, қақпа сервосы жұмысқа дайын!",
        )
    elif event_type == "garage_activation":
        category = payload.get("category") or "car"
        label = payload.get("label") or "Нысан"
        opened = bool(payload.get("gate_opened"))
        spot = payload.get("spot")
        person = payload.get("person")

        if category == "police":
            # Synchronize BOTH boards: open Uno #1 school barrier AND Uno #2 garage gate!
            school_hw.send_command("SERVO_OPEN", allow_virtual=True)
            fb = f"Шұғыл басымдық режимі! Полиция арнайы қызмет көлігі анықталды — кідіріссіз өту үшін мектеп шлагбаумы мен көлікжай қақпасын бір мезетте аштым!"
        elif category == "delivery":
            fb = "Қош келдіңіз! Мектеп асханасына азық-түлік жеткізетін қызметтік фургон тіркелді, жүк түсіру үшін көлікжай қақпасы ашылды!"
        elif category == "car":
            fb = (
                f"Қуанышпен қарсы аламыз! Тіркелген жеңіл көлік анықталды, қақпа ашық — сізге бос тұрған {spot or 'A1'} тұрақ орнын дайындап қойдым, күніңіз сәтті өтсін!"
                if opened
                else "Кешіріңіз, қазір көлікжайдағы барлық сегіз тұрақ орны толы екен, сәл күте тұруыңызды сұраймын."
            )
        elif category == "face_ok":
            fb = f"Алақай, қош келдіңіз, {person or 'досым'}! Жүзіңізді бірден таныдым, көңіл-күйіңіз қалай? Сіз үшін қақпаны аштым, бүгінгі күніңізге зор сәттілік тілеймін!"
        elif category in ("bicycle", "motorcycle"):
            fb = f"Жарайсың! Экологиялық таза {label.lower()}пен келгенің табиғатқа үлкен қамқорлық — қақпа ашық, жолың болсын!"
        elif category == "bus":
            fb = "Мектеп автобусы келіп тоқтады! Оқушылар қауіпсіз түсуі үшін алдыңғы аялдама аймағы босатылды, сабақтарың сәтті өтсін!"
        elif category == "face_unknown":
            fb = "Назар аударыңыз! Бұл нысан көлікжай базасында тіркелмегендіктен, қауіпсіздік мақсатында қақпа жабық күйінде қалды."
        else:
            fb = payload.get("speak_text") or f"{label} анықталды."

        detail = f"Қақпа: {'АШЫЛДЫ (0°)' if opened else 'ЖАБЫҚ (90°)'}"
        if spot:
            detail += f" · Орын: {spot}"
        db.add_log("Ақылды көлікжай · AI", event_type, label, detail, "success" if opened else "warning")
        _queue_dynamic_spoken_event(f"garage_{category}", payload, fb)

    elif event_type == "garage_gate":
        opened = bool(payload.get("open"))
        reason = str(payload.get("reason") or "")
        db.add_log(
            "Ақылды көлікжай · D3",
            event_type,
            f"Көлікжай қақпасы {'АШЫЛДЫ (0°)' if opened else 'ЖАБЫЛДЫ (90°)'}",
            reason,
            "info",
        )
        if "Веб-панель" in reason:
            fb = (
                "Көлікжай қақпасының сервосы нөл градусқа бұрылып ашылды, кіруге рұқсат!"
                if opened
                else "Көлікжай қақпасы тоқсан градусқа түсіріліп, нысан қауіпсіз жабылды."
            )
            _queue_dynamic_spoken_event("manual_garage_gate", payload, fb)


school_hw = SmartSchoolController(uid_resolver=db.resolve_rfid, on_event=_on_school_event)
timed_devices = TimedDeviceRunner(school_hw)
garage_hw = SmartGarageController(
    project_root=ROOT_DIR,
    faces_dir=FACES_DIR,
    on_event=_on_garage_event,
)
garage_hw.sync_faces(db.list_faces())


def _on_dual_board_event(event_type: str, payload: dict[str, Any]) -> None:
    if event_type == "both_boards_online":
        u1 = f"{payload.get('uno1_port')} ({payload.get('uno1_cable')})"
        u2 = f"{payload.get('uno2_port')} ({payload.get('uno2_cable')})"
        db.add_log(
            "Қос Arduino (USB + Type-C)",
            "dual_online",
            "⚡ Екі Arduino Uno платасы да бір уақытта қосылды!",
            f"Uno #1: {u1} · Uno #2: {u2}",
            "success",
        )
        _queue_dynamic_spoken_event(
            "both_arduino_boards_simultaneous_online",
            payload,
            f"Керемет жаңалық! Ю-Эс-Би және Тайп-Си арқылы жалғанған екі Ардуино Уно платасы да бір уақытта танылып, қатар іске қосылды! Мектеп пен Ақылды көлікжай синхронды жұмысқа толық дайын!",
            alert_banner={
                "level": "ok",
                "title": "⚡ ҚОС ARDUINO UNO ҚАТАР ІСКЕ ҚОСЫЛДЫ (USB + Type-C)!",
                "detail": f"Мектеп: {u1} · Ақылды көлікжай: {u2}",
            },
        )


dual_boards = DualArduinoCoordinator(school_hw, garage_hw, on_dual_event=_on_dual_board_event)


# ---------------- Auth Helpers ----------------

def _current_user() -> dict[str, Any] | None:
    uid = session.get("user_id")
    if not uid:
        return None
    return db.get_user_by_id(int(uid))


def login_required(fn: Callable[..., Any]) -> Callable[..., Any]:
    @functools.wraps(fn)
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        user = _current_user()
        if not user:
            return jsonify(ok=False, error="Алдымен жүйеге кіріңіз (Кіру / Демо-режим)"), 401
        return fn(*args, **kwargs)

    return wrapper


def admin_required(fn: Callable[..., Any]) -> Callable[..., Any]:
    @functools.wraps(fn)
    def wrapper(*args: Any, **kwargs: Any) -> Any:
        user = _current_user()
        if not user:
            return jsonify(ok=False, error="Бұл әрекет үшін Админ ретінде жүйеге кіріңіз"), 401
        if user.get("role") != "admin":
            return jsonify(ok=False, error="Тек Бас Админ басқара алады"), 403
        return fn(*args, **kwargs)

    return wrapper


def _build_live_ai_context() -> dict[str, Any]:
    s = school_hw.get_snapshot()
    g = garage_hw.get_snapshot()
    cls_state = db.get_classroom_state()
    return {
        "school_occupancy_live": s["counts"],
        "comfort_index_100": s["comfort_index"],
        "lockdown_active": s["lockdown_active"],
        "bell_mode": "Сабақ үстінде" if s["bell_mode"] == "lesson" else "Үзіліс",
        "smart_school_uno1": {
            "connected": s["connected"],
            "mode": s["mode"],
            "port": s["port"],
            "parking_distance_cm": s["distance"],
            "barrier_servo_deg": s["servo"],
            "classroom_light_adc": s["light"],
            "classroom_white_led_on": s["white_led"],
            "eco_wh_saved": s["eco_wh_saved"],
            "classroom_sound_state": "ШУ ДАБЫЛЫ" if s["sound"] == 0 else ("ТЫНЫШ" if s["sound"] == 1 else "белгісіз"),
            "noise_strikes": s["noise_strikes"],
            "garden_soil_moisture_pct": s["moisture"],
            "garden_pump_relay_on": s["relay"],
            "water_pumped_ml": s["water_ml"],
            "lcd_screen": f"{s['lcd_line1']} | {s['lcd_line2']}",
            "cafeteria_queue_people": s["cafeteria_people"],
        },
        "smart_garage_uno2": {
            "connected": g["connected"],
            "mode": g["mode"],
            "port": g["port"],
            "gate_open": g["gate_open"],
            "free_parking_spots": f"{g['free_spots']}/8",
            "last_ai_detection": g["last_detection"],
        },
        "smart_classroom_10_students": {
            "subject": cls_state["session"]["subject_kk"],
            "teacher": cls_state["session"]["teacher_name"],
            "present_count": f"{cls_state['present_count']}/{cls_state['total_students']}",
            "present_students": [st["full_name"] for st in cls_state["students"] if st["present"]],
            "absent_students": [st["full_name"] for st in cls_state["students"] if not st["present"]],
        },
    }


# ---------------- Frontend Static & Root Serving ----------------

BLOCKED_PREFIXES = ("backend", "instance", "models", ".git", "SmartGarage_FINAL", "mobile-site")
BLOCKED_FILES = {".env", ".env.example", "app.py", "setup_key.py", "requirements.txt"}


@app.get("/")
def serve_index() -> Any:
    return send_from_directory(ROOT_DIR, "index.html")


@app.get("/<path:rel_path>")
def serve_project_files(rel_path: str) -> Any:
    norm = rel_path.replace("\\", "/").lstrip("/")
    if not norm or norm.startswith(".") or norm in BLOCKED_FILES:
        abort(404)
    first_seg = norm.split("/", 1)[0]
    if first_seg in BLOCKED_PREFIXES or norm.endswith((".py", ".db", ".sqlite", ".pt")):
        abort(404)
    target = (ROOT_DIR / norm).resolve()
    if not str(target).startswith(str(ROOT_DIR)) or not target.is_file():
        abort(404)
    return send_from_directory(ROOT_DIR, norm)


# ---------------- Unified Live State ----------------

@app.get("/api/ports")
def api_ports() -> Any:
    return jsonify(dual_boards.list_ports_detailed())


@app.get("/api/live/state")
def api_live_state() -> Any:
    settings = db.get_settings()
    voice = settings.get("tts_voice", "Leda")
    with _voice_event_lock:
        ve = dict(_latest_voice_event)
    classroom_bridge.start()
    full_classroom = db.get_classroom_state()
    classroom = _classroom_for_user(full_classroom)
    school = school_hw.get_snapshot()
    counts = school.get("counts") or {}
    present_students = int(full_classroom.get("present_count", 0))
    students = int(counts.get("students", 0)) + present_students
    qr_lesson_in_progress = present_students > 0 and bool(full_classroom.get("session", {}).get("qr_token"))
    teachers = int(counts.get("teachers", 0)) + int(qr_lesson_in_progress)
    parents = int(counts.get("parents", 0))
    school["attendance_counts"] = {"students": students, "teachers": teachers, "parents": parents,
                                   "total": students + teachers + parents}
    return jsonify(
        {
            "ok": True,
            "ts": time.strftime("%H:%M:%S"),
            "phone_origin": PHONE_ORIGIN,
            "dual": dual_boards.get_dual_status(),
            "school": school,
            "cafeteria_queue": cafeteria_queue.snapshot(),
            "timed_rule": timed_devices.snapshot(),
            "garage": garage_hw.get_snapshot(),
            "classroom": classroom,
            "classroom_sites": classroom_bridge.status(classroom["session"]["qr_token"]),
            "voice_event": ve,
            "auth": {"user": _current_user()},
            "ai": ai_service.get_status(current_voice=voice),
            "settings": settings,
            "recent_logs": db.list_logs(limit=20),
        }
    )


@app.get("/api/status")
def api_legacy_status() -> Any:
    return jsonify(school_hw.get_snapshot())


# ---------------- Board #1: Smart School & Top-20 Smart Features ----------------

@app.post("/api/hardware/auto-connect")
def api_hardware_auto_connect() -> Any:
    res = dual_boards.auto_connect_available_boards(triggered_by="manual")
    if res.get("ok"):
        d = res.get("dual") or {}
        if d.get("uno1_port"):
            db.set_setting("school_port", d["uno1_port"])
        if d.get("uno2_port"):
            db.set_setting("garage_port", d["uno2_port"])
        if d.get("uno2_protocol"):
            db.set_setting("garage_protocol", d["uno2_protocol"])
        return jsonify(res)
    return jsonify(res), 400


@app.post("/api/hardware/hotplug")
def api_hardware_hotplug() -> Any:
    body = request.get_json(silent=True) or {}
    enabled = dual_boards.set_hotplug(bool(body.get("enabled", True)))
    return jsonify(ok=True, hotplug_enabled=enabled, dual=dual_boards.get_dual_status())


@app.post("/api/hardware/dual-sync-test")
def api_hardware_dual_sync_test() -> Any:
    res = dual_boards.execute_dual_sync_test()
    db.add_log("Қос Arduino (USB + Type-C)", "dual_sync_test", "🔄 Қос серво бір мезетте тексерілді (Uno#1 D2 + Uno#2 D3)", res.get("message", ""), "success")
    _queue_dynamic_spoken_event(
        "dual_arduino_simultaneous_servo_test",
        res.get("dual") or {},
        "Екі Ардуино Уно платасының синхронды тесті орындалды! Ю-Эс-Би және Тайп-Си порттарындағы мектеп шлагбаумы мен көлікжай қақпасы бір мезетте қатар ашылды!",
    )
    return jsonify(res)


@app.post("/api/connect")
@app.post("/api/school/connect")
def api_school_connect() -> Any:
    body = request.get_json(silent=True) or {}
    port = str(body.get("port") or "").strip()
    baud = int(body.get("baud") or 9600)
    g_snap = garage_hw.get_snapshot()
    if g_snap.get("connected") and g_snap.get("port") == port:
        return jsonify(ok=False, error=f"{port} порты қазір Uno #2 (Ақылды көлікжай) платасында жұмыс істеп тұр! Екінші портты таңдаңыз."), 400
    dual_boards.clear_manual_disconnect(port)
    ok, msg = school_hw.connect(port, baud)
    if ok:
        db.set_setting("school_port", port)
        if garage_hw.get_snapshot().get("connected"):
            _on_dual_board_event("both_boards_online", dual_boards.get_dual_status())
        return jsonify(ok=True, port=port, message=f"Uno #1 қосылды: {port} ({dual_boards.get_cable_hint(port)})")
    return jsonify(ok=False, error=msg), 400


@app.post("/api/disconnect")
@app.post("/api/school/disconnect")
def api_school_disconnect() -> Any:
    old_port = school_hw.get_snapshot().get("port")
    dual_boards.mark_manual_disconnect(old_port)
    school_hw.disconnect()
    return jsonify(ok=True)


@app.post("/api/command")
@app.post("/api/school/command")
def api_school_command() -> Any:
    body = request.get_json(silent=True) or {}
    cmd = str(body.get("command") or "").strip()
    allow_virtual = bool(body.get("allow_virtual", True))
    if timed_devices.snapshot()["active"]:
        if cmd.upper() == "WORK_STOP":
            timed_devices.stop()
        else:
            return jsonify(ok=False, error="Алдымен уақыттық пәрменді тоқтатыңыз."), 409
    ok, msg = school_hw.send_command(cmd, allow_virtual=allow_virtual)
    if ok:
        db.add_log("Smart School · Басқару", "command", f"Команда: {cmd}", msg, "info")
        return jsonify(ok=True, message=msg, school=school_hw.get_snapshot())
    return jsonify(ok=False, error=msg), 400


@app.post("/api/school/reset-rfid")
def api_school_reset_rfid() -> Any:
    school_hw.reset_last_rfid()
    return jsonify(ok=True, school=school_hw.get_snapshot())


@app.post("/api/school/reset-counts")
def api_school_reset_counts() -> Any:
    snap = school_hw.reset_occupancy_counts()
    db.add_log("Мектеп Санағышы", "reset_counts", "Мектептегі адам санағышы нөлденді (0)", "", "info")
    _queue_dynamic_spoken_event(
        "occupancy_reset",
        {"counts": snap["counts"]},
        "Мектептегі келушілер санағышы тазартылып, жаңа оқу күніне дайындалды!",
    )
    return jsonify(ok=True, school=snap)


@app.post("/api/school/adjust-count")
def api_school_adjust_count() -> Any:
    body = request.get_json(silent=True) or {}
    role_code = str(body.get("role_code") or "student")
    delta = int(body.get("delta") or -1)
    snap = school_hw.adjust_occupancy(role_code, delta)
    return jsonify(ok=True, school=snap)


@app.post("/api/school/lockdown")
def api_school_lockdown() -> Any:
    body = request.get_json(silent=True) or {}
    active = bool(body.get("active", True))
    reason = str(body.get("reason") or "Веб-интерфейстен қауіпсіздік командасы")
    snap = school_hw.set_lockdown(active, reason=reason)
    return jsonify(ok=True, school=snap)


@app.post("/api/school/bell")
def api_school_bell() -> Any:
    body = request.get_json(silent=True) or {}
    mode = str(body.get("mode") or "lesson")
    snap = school_hw.set_bell_mode(mode)
    return jsonify(ok=True, school=snap)


@app.post("/api/school/briefing")
def api_school_briefing() -> Any:
    ctx = _build_live_ai_context()
    occ = ctx["school_occupancy_live"]
    cls_info = ctx["smart_classroom_10_students"]
    fb = (
        f"Қайырлы күн! SchoolMind тірі брифингі: қазір мектеп ішінде {occ['students']} оқушы, "
        f"{occ['teachers']} мұғалім және {occ['parents']} ата-ана бар. "
        f"{cls_info['subject']} сабағында QR және ЭЦҚ арқылы {cls_info['present_count']} оқушы белгіленді. "
        f"Мектептің жайлылық индексі {ctx['comfort_index_100']} пайыз, барлық ақылды жүйелер мінсіз жұмыс істеп тұр!"
    )
    _queue_dynamic_spoken_event("morning_school_briefing", ctx, fb)
    db.add_log("AYU Брифинг", "briefing", "🎙️ Толық мектеп брифингі баяндалды", f"Жайлылық: {ctx['comfort_index_100']}%", "success")
    return jsonify(ok=True, message="AYU тірі мектеп брифингін баяндап жатыр...")


@app.get("/api/school/export-csv")
def api_school_export_csv() -> Any:
    cls_state = db.get_classroom_state()
    logs = db.list_logs(limit=200)
    buf = io.StringIO()
    buf.write("\ufeff")  # UTF-8 BOM for Excel
    writer = csv.writer(buf)
    writer.writerow(["=== 10-А СЫНЫП ОҚУШЫЛАРЫНЫҢ QR / ЭЦҚ ҚАТЫСУ ЕСЕБІ ==="])
    writer.writerow(["№", "Оқушы", "Логин", "Ата-анасы", "ЭЦҚ Сериясы", "Қатысу күйі", "Растау әдісі", "Уақыты", "Крипто-Хэш"])
    for st in cls_state["students"]:
        writer.writerow([
            st["student_no"],
            st["full_name"],
            st["username"],
            st["parent_name"],
            st["cert_serial"],
            "САБАҚТА БАР" if st["present"] else "КҮТУДЕ",
            st["method"] or "—",
            st["checked_at"] or "—",
            st["signature_hash"] or "—",
        ])
    writer.writerow([])
    writer.writerow(["=== ЖҮЙЕЛІК ОҚИҒАЛАР МЕН ДАТЧИКТЕР ЖУРНАЛЫ ==="])
    writer.writerow(["Уақыты", "Дереккөз", "Түрі", "Оқиға", "Мәлімет"])
    for lg in logs:
        writer.writerow([lg["created_at"], lg["source"], lg["event_type"], lg["title"], lg["detail"]])

    return Response(
        buf.getvalue(),
        mimetype="text/csv; charset=utf-8",
        headers={"Content-Disposition": "attachment; filename=SchoolMind_Attendance_Analytics.csv"},
    )


@app.post("/api/school/cafeteria")
def api_school_cafeteria() -> Any:
    body = request.get_json(silent=True) or {}
    count = int(body.get("people_count") or 0)
    cam_on = bool(body.get("camera_on", True))
    school_hw.set_cafeteria_status(count, cam_on)
    return jsonify(ok=True, cafeteria_people=count)


@app.post("/api/school/cafeteria/queue")
def api_cafeteria_queue() -> Any:
    if request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
        abort(404)
    body = request.get_json(silent=True) or {}
    action = body.get("action")
    if action == "start":
        try:
            return jsonify(ok=True, queue=cafeteria_queue.start(body.get("direction") or "left"))
        except (TypeError, ValueError) as err:
            return jsonify(ok=False, error=str(err)), 400
    if action == "stop":
        ok, state = cafeteria_queue.stop(body.get("generation"))
        if ok:
            school_hw.set_cafeteria_status(0, False)
        return jsonify(ok=ok, queue=state), 200 if ok else 409
    if action == "next":
        ok, state = cafeteria_queue.advance(body.get("generation"), body.get("turn"))
        if ok:
            school_hw.set_cafeteria_status(state["queue_people"], True)
        return jsonify(ok=ok, queue=state), 200 if ok else 409
    return jsonify(ok=False, error="Кезек командасы түсініксіз."), 400


@app.post("/api/school/simulate")
def api_school_simulate() -> Any:
    body = request.get_json(silent=True) or {}
    preset = str(body.get("preset") or "")
    snap = school_hw.simulate_telemetry(preset, custom=body)
    return jsonify(ok=True, school=snap)


# ---------------- Board #2: Smart Garage Endpoints ----------------

@app.post("/api/garage/connect")
def api_garage_connect() -> Any:
    body = request.get_json(silent=True) or {}
    port = str(body.get("port") or "").strip()
    protocol = str(body.get("protocol") or "firmata").strip().lower()
    s_snap = school_hw.get_snapshot()
    if s_snap.get("connected") and s_snap.get("port") == port:
        return jsonify(ok=False, error=f"{port} порты қазір Uno #1 (Мектеп) платасында жұмыс істеп тұр! Екінші портты таңдаңыз."), 400
    dual_boards.clear_manual_disconnect(port)
    ok, msg = garage_hw.connect(port, protocol=protocol)
    if ok:
        db.set_setting("garage_port", port)
        db.set_setting("garage_protocol", protocol)
        if school_hw.get_snapshot().get("connected"):
            _on_dual_board_event("both_boards_online", dual_boards.get_dual_status())
        return jsonify(ok=True, port=port, protocol=protocol, message=f"{msg} · {dual_boards.get_cable_hint(port)}")
    return jsonify(ok=False, error=msg), 400


@app.post("/api/garage/disconnect")
def api_garage_disconnect() -> Any:
    old_port = garage_hw.get_snapshot().get("port")
    dual_boards.mark_manual_disconnect(old_port)
    garage_hw.disconnect()
    return jsonify(ok=True)


@app.post("/api/garage/gate")
def api_garage_gate() -> Any:
    body = request.get_json(silent=True) or {}
    open_gate = bool(body.get("open", True))
    if open_gate and school_hw.get_snapshot().get("lockdown_active"):
        return jsonify(ok=False, error="«ӨТУГЕ БОЛМАЙДЫ» қауіпсіздік бұғаты қосулы!"), 400
    hardware_only = body.get("allow_virtual") is False
    if hardware_only and not garage_hw.get_snapshot()["connected"]:
        return jsonify(ok=False, error="Гараждың USB тақшасын жалғаңыз."), 409
    try:
        hold = float(body.get("hold_seconds") or 6.0)
    except (TypeError, ValueError):
        return jsonify(ok=False, error="Қақпаның ашық тұру уақыты жарамсыз."), 400
    reason = "AYU дауыстық пәрмені" if hardware_only else "Веб-панельден басқару"
    snap = garage_hw.set_gate(open_gate, hold_seconds=hold, reason=reason)
    if hardware_only and (not snap["connected"] or snap.get("error")):
        return jsonify(ok=False, error="Гараж сервосына пәрмен жіберілмеді."), 503
    return jsonify(ok=True, garage=snap)


@app.post("/api/garage/spot-toggle")
def api_garage_spot_toggle() -> Any:
    body = request.get_json(silent=True) or {}
    idx = int(body.get("spot_index") or 0)
    return jsonify(ok=True, garage=garage_hw.toggle_spot_virtual(idx))


@app.post("/api/garage/simulate")
def api_garage_simulate() -> Any:
    body = request.get_json(silent=True) or {}
    category = str(body.get("category") or "car")
    person = body.get("person")
    gender = str(body.get("gender") or "m")
    ev = garage_hw.trigger_activation(category, person_name=person, gender=gender, cooldown_sec=0.0)
    return jsonify(ok=True, event=ev, garage=garage_hw.get_snapshot())


_school_camera_opened = False
_demo_gate_lock = threading.Lock()
_demo_gate_seen: dict[str, tuple[str | None, float]] = {}


def _confirm_school_vehicle(detections: list[dict[str, Any]]) -> tuple[bool, bool]:
    global _school_vehicle_seen_at, _school_camera_opened
    board = school_hw.get_snapshot()
    car = any(item.get("kind") == "car" and item.get("conf", 0) >= 0.55 for item in detections)
    now = time.monotonic()
    with _school_camera_lock:
        if board.get("demo_mode") != "post_camera" or not car:
            _school_vehicle_seen_at = 0.0
            _school_camera_opened = False
            return False, False
        confirmed = 0 < now - _school_vehicle_seen_at <= 4
        if not confirmed:
            _school_camera_opened = False
        _school_vehicle_seen_at = now
        if not (confirmed and not _school_camera_opened and board["connected"]
                and board.get("work_enabled") and not board["lockdown_active"] and not board["servo"]):
            return confirmed, False
        sent, _ = school_hw.send_command("POST_CAMERA_OPEN", allow_virtual=False)
        _school_camera_opened = sent
        return confirmed, sent


def _apply_demo_garage_gate(mode: str, observation: dict[str, Any], run_id: str) -> None:
    face = mode == "demo-face"
    key = observation.get("key") if face and observation.get("status") == "registered" else None
    if not face and observation.get("allowed") is True:
        category = observation.get("category")
        if category in {"car", "motorcycle", "bicycle"}:
            key = category
    now = time.monotonic()
    with _demo_gate_lock:
        previous, last_seen = _demo_gate_seen.get(mode, (None, 0.0))
        signature = f"{run_id}:{key}" if key else None
        gate = garage_hw.get_snapshot()
        if signature and (signature != previous or now - last_seen > 5) and gate["connected"]:
            reason = "Face ID · Тіркелген адам" if face else "Камера · Көлікке рұқсат"
            gate = garage_hw.set_gate(True, hold_seconds=4, reason=reason)
        _demo_gate_seen[mode] = (signature, now)
        observation["gate_open"] = bool(gate.get("gate_open"))
@app.get("/api/garage/demo-voice/<clip>.mp3")
def api_garage_demo_voice(clip: str) -> Any:
    if request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
        abort(404)
    path = legacy_garage.voice_file(clip)
    if path is None:
        abort(404)
    return send_file(path, mimetype="audio/mpeg")


@app.get("/camera-cards")
def camera_card_sheet() -> Any:
    if request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
        abort(404)
    return render_template("camera_cards.html", roles=CAMERA_CARD_ROLES)


@app.get("/camera-cards/<role>.png")
def camera_card_marker(role: str) -> Any:
    if request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1") or role not in CAMERA_CARD_ROLES:
        abort(404)
    image = io.BytesIO()
    camera_cards.marker(role).save(image, format="PNG")
    image.seek(0)
    return send_file(image, mimetype="image/png", max_age=0)


def _analyze_camera_card(img_bytes: bytes) -> Any:
    if request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
        abort(404)
    if len(img_bytes) > 2_000_000:
        return jsonify(ok=False, error="Камера кадры тым үлкен."), 413
    scene = request.args.get("run_id", "")[:40]
    if not scene:
        return jsonify(ok=False, error="Карта камерасын қайта қосыңыз."), 400
    state = school_hw.get_snapshot()
    if state.get("demo_mode") != "rfid" or not state.get("work_enabled") or not state.get("connected"):
        return jsonify(ok=False, error="Алдымен карта сынағын іске қосыңыз."), 409
    try:
        role, box, changed = camera_cards.match(img_bytes, scene)
    except ValueError as error:
        return jsonify(ok=False, error=str(error)), 400
    if role is None:
        return jsonify(ok=True, detections=[])
    label, uid = CAMERA_CARD_ROLES[role]
    record = db.resolve_rfid(uid)
    if not record or not record["authorized"]:
        camera_cards.retry(role)
        return jsonify(ok=False, error="Бұл рөл картасы базаға қосылмаған."), 403
    if changed:
        ok, error = school_hw.send_command(f"DEMO_CARD_{role.upper()}", allow_virtual=False)
        if not ok:
            camera_cards.retry(role)
            return jsonify(ok=False, error=error), 409
    return jsonify(ok=True, role=label, sent=changed,
                   detections=[{"box": box, "label": label + " · QR", "color": "#38bdf8"}] if box else [])


@app.post("/api/garage/analyze-frame")
def api_garage_analyze_frame() -> Any:
    img_bytes = b""
    if "frame" in request.files:
        img_bytes = request.files["frame"].read()
    else:
        body = request.get_json(silent=True) or {}
        b64 = str(body.get("image_base64") or "")
        if "," in b64:
            b64 = b64.split(",", 1)[1]
        if b64:
            img_bytes = base64.b64decode(b64)

    if not img_bytes:
        return jsonify(ok=False, error="Камера кадры бос"), 400

    mode = request.args.get("mode", "both")
    if mode == "card-qr":
        return _analyze_camera_card(img_bytes)
    if mode in ("demo-face", "demo-vehicle", "demo-brand"):
        if request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
            abort(404)
        if len(img_bytes) > 2_000_000:
            return jsonify(ok=False, error="Камера кадры тым үлкен."), 413
        try:
            result = legacy_garage.analyze(mode, img_bytes)
            if result.get("ok") and request.args.get("live_presentation") == "1":
                _apply_demo_garage_gate(mode, result["presentation"], request.args.get("run_id", "")[:50])
        except (OSError, RuntimeError) as err:
            return jsonify(ok=False, error=str(err)), 503
        return jsonify(result), 200 if result["ok"] else 503
    if mode == "school-approach" and request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
        abort(404)
    queue_generation = request.args.get("queue_generation", type=int)
    if queue_generation is not None and mode != "cafeteria":
        return jsonify(ok=False, error="Кезек үшін асхана камерасын таңдаңыз."), 400
    if queue_generation is not None:
        if request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
            abort(404)
        state = cafeteria_queue.snapshot()
        if not state["running"] or state["generation"] != queue_generation:
            return jsonify(ok=False, queue=state), 409
    res = garage_hw.analyze_frame_bytes(
        img_bytes,
        enable_yolo=True,
        person_only=mode == "cafeteria",
        enable_face=mode in ("both", "garage"),
        allow_actuation=mode in ("both", "garage"),
    )
    if res.get("ok"):
        vehicle_confirmed = False
        school_gate_synced = False
        if mode in ("cafeteria", "both"):
            if request.args.get("sync_cafeteria", "1") == "1":
                ppl = int(res.get("person_count") or 0)
                prev_ppl = school_hw.get_snapshot().get("cafeteria_people") or 0
                if queue_generation is not None:
                    queue_state, overlays = cafeteria_queue.observe(queue_generation, res["detections"])
                    if queue_state is None:
                        return jsonify(ok=False, queue=cafeteria_queue.snapshot()), 409
                    res["cafeteria_queue"] = queue_state
                    res["detections"] = overlays
                    ppl = queue_state["visible"]
                    res["person_count"] = ppl
                queue_people = res["cafeteria_queue"]["queue_people"] if queue_generation is not None else ppl
                school_hw.set_cafeteria_status(queue_people, True)
                if queue_generation is None and ppl >= 4 and prev_ppl < 4:
                    _queue_dynamic_spoken_event(
                        "cafeteria_queue_alert",
                        {"people_count": ppl},
                        f"Ортақ камера навигаторы хабарлайды: асхана кезегінде {ppl} адам тұр, күту уақыты шамамен {max(0, ppl - 1) * TURN_SECONDS // 60} минут.",
                    )
        if mode == "school-approach":
            vehicle_confirmed, school_gate_synced = _confirm_school_vehicle(res["detections"])
        res["shared_dual_board"] = {
            "mode": mode,
            "usb_garage_d3_open": bool(garage_hw.get_snapshot().get("gate_open")),
            "typec_school_d2_synced": school_gate_synced,
            "school_vehicle_confirmed": vehicle_confirmed,
            "cafeteria_people": int(res.get("person_count") or 0),
        }
    return jsonify(res)


# ---------------- Dedicated Block: «🎓 Ақылды Сынып · QR & ЭЦҚ Қатысу Жүйесі» ----------------

def _classroom_for_user(state: dict[str, Any]) -> dict[str, Any]:
    user = _current_user()
    if not user or user["role"] != "parent":
        return state
    students = [st for st in state["students"] if st["parent_username"] == user["username"]]
    numbers = {st["student_no"] for st in students}
    present = sum(st["present"] for st in students)
    return {
        **state, "students": students, "total_students": len(students),
        "present_count": present, "absent_count": len(students) - present,
        "parent_notifications": [
            note for note in state["parent_notifications"] if note["student_no"] in numbers
        ],
    }


@app.route("/attendance", methods=["GET", "POST"])
def attendance_panel() -> Any:
    csrf = session.get("attendance_csrf")
    if not csrf:
        csrf = session["attendance_csrf"] = secrets.token_urlsafe(24)
    user = _current_user()
    error = ""
    if request.method == "POST":
        if not secrets.compare_digest(csrf, request.form.get("csrf", "")):
            abort(400)
        action = request.form.get("action")
        if action == "login":
            match = db.authenticate(request.form.get("username", "").strip(), request.form.get("password", ""))
            if match:
                session.clear()
                session["user_id"] = match["id"]
                return redirect("/attendance", code=303)
            error = "Логин немесе құпиясөз сәйкес келмеді."
        elif action == "logout":
            session.clear()
            return redirect("/attendance", code=303)
        elif user and user["role"] in {"teacher", "admin"} and action in {"present", "absent", "notify"}:
            student_no = request.form.get("student_no", type=int)
            message = request.form.get("message", "").strip()[:300]
            if student_no and db.update_teacher_attendance(request.form.get("lesson", ""), student_no, action, message):
                return redirect("/attendance", code=303)
            error = "Өзгеріс сақталмады. Белсенді сабақ пен оқушыны тексеріңіз."
        elif user and user["role"] in {"teacher", "admin"} and action == "lesson":
            db.start_or_update_lesson(
                request.form.get("subject", "").strip()[:80], request.form.get("room", "").strip()[:60],
                user["full_name"], reset_attendance=True,
            )
            return redirect("/attendance", code=303)
        else:
            abort(403)
    state = _classroom_for_user(db.get_classroom_state()) if user else None
    qr_target = None
    if user and user["role"] in {"teacher", "admin"}:
        token = state["session"]["qr_token"]
        sites = classroom_bridge.status(token)
        if sites.get("configured"):
            if sites.get("ready"):
                qr_target = f"{sites['origin']}/student?qr_session={token}"
        else:
            qr_target = f"{PHONE_ORIGIN or request.host_url.rstrip('/')}/student?qr_session={token}"
    return Response(
        render_template("attendance.html", account=user, state=state, csrf=csrf, error=error, qr_target=qr_target),
        headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"},
    )


@app.get("/api/classroom/state")
def api_classroom_state() -> Any:
    return jsonify(ok=True, **_classroom_for_user(db.get_classroom_state()))


@app.get("/api/classroom/qr.svg")
def api_classroom_qr_svg() -> Any:
    """Render a crisp, phone-scannable ISO QR Code SVG pointing to the live lesson check-in URL."""
    target_url = (request.args.get("url") or "").strip()
    if not target_url:
        cls_state = db.get_classroom_state()
        token = cls_state["session"]["qr_token"]
        origin = request.host_url.rstrip("/")
        target_url = f"{origin}/?qr_session={token}#smart-class"

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=4,
    )
    qr.add_data(target_url)
    qr.make(fit=True)
    img = qr.make_image(image_factory=qrcode.image.svg.SvgPathImage)
    buf = io.BytesIO()
    img.save(buf)
    return Response(buf.getvalue(), mimetype="image/svg+xml", headers={"Cache-Control": "no-store"})


@app.post("/api/classroom/session")
def api_classroom_update_session() -> Any:
    user = _current_user()
    if not user or user["role"] not in ("teacher", "admin"):
        return jsonify(ok=False, error="Сабақ QR-ын ашу үшін мұғалім немесе әкімші аккаунтымен кіріңіз."), 403
    body = request.get_json(silent=True) or {}
    subject_kk = str(body.get("subject_kk") or "Информатика")
    room_kk = str(body.get("room_kk") or "102 · Информатика зертханасы")
    teacher_name = user["full_name"] if user["role"] == "teacher" else str(body.get("teacher_name") or "Гүлнар Сейітқызы")
    reset_att = bool(body.get("reset_attendance", False))
    state = db.start_or_update_lesson(subject_kk, room_kk, teacher_name, reset_attendance=reset_att)
    db.add_log("Ақылды Сынып", "lesson_qr", f"Мұғалім QR-коды жаңартылды: {subject_kk}", room_kk, "info")
    _queue_dynamic_spoken_event(
        "teacher_qr_ready",
        {"subject": subject_kk, "room": room_kk, "teacher": teacher_name},
        f"Құрметті оқушылар! {subject_kk} сабағының тірі кью-ар коды мұғалім экранында ашылды. Телефондарыңызбен сканерлеп немесе электронды цифрлық қолтаңба кілтімен сабақта бар екендеріңізді растаңыздар!",
    )
    return jsonify(ok=True, **state)


@app.post("/api/classroom/reset")
def api_classroom_reset() -> Any:
    user = _current_user()
    if not user or user["role"] not in ("teacher", "admin"):
        return jsonify(ok=False, error="Сыныпты мұғалім немесе әкімші жаңарта алады."), 403
    state = db.reset_classroom_attendance()
    db.add_log("Ақылды Сынып", "reset_class", "10 оқушының қатысу тізімі жаңа сабаққа тазартылды", "", "info")
    return jsonify(ok=True, **state)


@app.get("/api/classroom/student/<int:student_no>/ecp")
def api_classroom_download_ecp(student_no: int) -> Any:
    built = db.build_student_ecp_file(student_no)
    if not built:
        abort(404)
    filename, payload = built
    if request.args.get("json") == "1":
        return jsonify(ok=True, filename=filename, ecp=payload)
    raw = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
    return Response(
        raw,
        mimetype="application/json; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _announce_parent_class_checkin(ev_info: dict[str, Any]) -> None:
    student_name = ev_info["student_name"]
    parent_name = ev_info["parent_name"]
    subject_kk = ev_info["subject_kk"]
    method = ev_info["method"]
    db.add_log(
        "Ақылды Сынып · Ата-ана Ескертуі",
        "class_checkin",
        f"✅ {student_name} сабақта бар ({subject_kk})",
        f"{method} · Ата-анасы {parent_name}-ға хабарлама жіберілді",
        "success",
    )
    fallback_voice = (
        f"Құрметті ата-ана {parent_name}! Сізге қуанышты хабарлама: балаңыз {student_name} дәл қазір мектепте, "
        f"{subject_kk} сабағында отыр! Қатысуы {method.replace('📱 ', '').replace('🔐 ', '')} арқылы сәтті расталды, алаңдамаңыз!"
    )
    _queue_dynamic_spoken_event(
        "parent_qr_ecp_attendance_alert",
        ev_info,
        fallback_voice,
        alert_banner={
            "level": "ok",
            "title": f"📲 АТА-АНАҒА ЕСКЕРТУ: {student_name} — {subject_kk} сабағында отыр!",
            "detail": ev_info["parent_message"],
        },
    )


classroom_bridge = ClassroomBridge(
    db, os.environ.get("SCHOOLMIND_SITE_URL", ""), os.environ.get("SCHOOLMIND_BRIDGE_KEY", ""),
    INSTANCE_DIR, _announce_parent_class_checkin,
)
classroom_bridge.prepare_named_accounts()


@app.post("/api/classroom/checkin/qr")
def api_classroom_checkin_qr() -> Any:
    body = request.get_json(silent=True) or {}
    user = _current_user()
    if not user or user["role"] == "parent":
        return jsonify(ok=False, error="Қатысуды белгілеу үшін оқушы не мұғалім аккаунтымен кіріңіз."), 403
    student_no = user.get("student_no") if user["role"] == "student" else body.get("student_no")
    if not str(student_no or "").isdecimal() or int(student_no) < 1:
        return jsonify(ok=False, error="Тізімнен оқушыны таңдаңыз."), 400

    qr_token = str(body.get("qr_token") or "").strip()
    if not qr_token:
        # Allow direct authenticated button scan against active teacher board
        qr_token = db.get_classroom_state()["session"]["qr_token"]

    ok, msg, ev_info = db.checkin_student_qr(int(student_no), qr_token)
    if not ok:
        return jsonify(ok=False, error=msg), 400

    if ev_info:
        _announce_parent_class_checkin(ev_info)
    return jsonify(ok=True, message=msg, event=ev_info, classroom=db.get_classroom_state())


@app.route("/student", methods=["GET", "POST"])
def student_phone_checkin() -> Any:
    token = (request.values.get("qr_session") or "").strip()
    lesson = db.get_classroom_state()["session"]
    valid = bool(token and token == lesson["qr_token"])
    success = False
    student_name = ""
    error = ""
    if request.method == "POST":
        if not valid:
            error = "Мұғалімнің жаңа QR-кодын сканерлеңіз."
        else:
            user = db.authenticate((request.form.get("username") or "").strip(), request.form.get("password") or "")
            if not user or user.get("role") != "student" or not user.get("student_no"):
                error = "Оқушының логині немесе құпиясөзі сәйкес келмеді."
            else:
                success, message, event = db.checkin_student_qr(user["student_no"], token)
                student_name = user["full_name"]
                if success and event:
                    _announce_parent_class_checkin(event)
                elif not success:
                    error = message
    html = render_template("student_checkin.html", token=token, valid=valid,
                           subject=lesson["subject_kk"], success=success, student_name=student_name, error=error)
    return Response(html, headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"})


@app.post("/api/classroom/checkin/ecp")
def api_classroom_checkin_ecp() -> Any:
    user = _current_user()
    pin_code = "1234"
    expected_sno: Optional[int] = None
    ecp_payload: Optional[dict[str, Any]] = None

    if "ecp_file" in request.files:
        raw_bytes = request.files["ecp_file"].read()
        pin_code = str(request.form.get("pin") or "1234")
        if request.form.get("student_no"):
            expected_sno = int(request.form["student_no"])
        try:
            ecp_payload = json.loads(raw_bytes.decode("utf-8", errors="ignore"))
        except Exception:
            return jsonify(ok=False, error="Жүктелген файл жарамды .ecp ЭЦҚ сертификаты емес"), 400
    else:
        body = request.get_json(silent=True) or {}
        pin_code = str(body.get("pin") or "1234")
        if body.get("student_no"):
            expected_sno = int(body["student_no"])
        if isinstance(body.get("ecp_data"), dict):
            ecp_payload = body["ecp_data"]
        elif body.get("quick_self") and (expected_sno or (user and user.get("student_no"))):
            sno = expected_sno or int(user["student_no"])
            built = db.build_student_ecp_file(sno)
            if built:
                _, ecp_payload = built

    if user and user.get("role") == "student" and user.get("student_no") and expected_sno is None:
        expected_sno = int(user["student_no"])

    if not ecp_payload:
        return jsonify(ok=False, error="ЭЦҚ (.ecp) кілт файлын таңдаңыз"), 400

    ok, msg, ev_info = db.checkin_student_ecp(ecp_payload, pin_code=pin_code, expected_student_no=expected_sno)
    if not ok or not ev_info:
        return jsonify(ok=False, error=msg), 400

    _announce_parent_class_checkin(ev_info)
    return jsonify(ok=True, message=msg, event=ev_info, classroom=db.get_classroom_state())


# ---------------- Authentication, Role Demo Switcher & Admin Panel ----------------

DEMO_LOGIN_CHOICES = {
    **{role: username for username, _, role in STAFF_ACCOUNTS},
    "parent": PARENT_LOGINS[0],
    **{f"student{i}": username for i, username in enumerate(STUDENT_LOGINS, start=1)},
}


@app.get("/api/auth/me")
def api_auth_me() -> Any:
    return jsonify(ok=True, user=_current_user())


@app.post("/api/auth/demo-login")
def api_auth_demo_login() -> Any:
    body = request.get_json(silent=True) or {}
    target = str(body.get("target") or "teacher").strip().lower()
    username = DEMO_LOGIN_CHOICES.get(target)
    if not username:
        return jsonify(ok=False, error="Аккаунт табылмады."), 400
    return jsonify(ok=True, username=username)


@app.post("/api/auth/login")
def api_auth_login() -> Any:
    body = request.get_json(silent=True) or {}
    username = str(body.get("username") or "").strip()
    password = str(body.get("password") or "")
    user = db.authenticate(username, password)
    if not user:
        return jsonify(ok=False, error="Логин немесе құпиясөз қате"), 401
    session["user_id"] = user["id"]
    db.add_log("Авторизация", "login", f"Жүйеге кірді: {user['full_name']}", f"Рөл: {user['role']}", "success")
    return jsonify(ok=True, user=user)


@app.post("/api/auth/register")
def api_auth_register() -> Any:
    body = request.get_json(silent=True) or {}
    req_role = "student"
    ok, msg, user = db.register_user(
        username=str(body.get("username") or ""),
        full_name=str(body.get("full_name") or ""),
        password=str(body.get("password") or ""),
        role=req_role,
    )
    if not ok or not user:
        return jsonify(ok=False, error=msg), 400
    session["user_id"] = user["id"]
    db.add_log("Авторизация", "register", f"Жаңа тіркелу: {user['full_name']}", f"@{user['username']} · {req_role}", "info")
    return jsonify(ok=True, message=msg, user=user)


@app.post("/api/auth/logout")
def api_auth_logout() -> Any:
    session.clear()
    return jsonify(ok=True)


@app.post("/api/auth/password")
@login_required
def api_auth_password() -> Any:
    user = _current_user()
    assert user is not None
    body = request.get_json(silent=True) or {}
    ok, msg = db.update_password(user["id"], str(body.get("new_password") or ""))
    return (jsonify(ok=True, message=msg) if ok else (jsonify(ok=False, error=msg), 400))


@app.get("/api/admin/overview")
@admin_required
def api_admin_overview() -> Any:
    settings = db.get_settings()
    return jsonify(
        ok=True,
        users=db.list_users(),
        rfid_cards=db.list_rfid_cards(),
        faces=db.list_faces(),
        classroom=db.get_classroom_state(),
        settings=settings,
        ai=ai_service.get_status(current_voice=settings.get("tts_voice", "Leda")),
        logs=db.list_logs(limit=60),
    )


@app.post("/api/admin/rfid")
@admin_required
def api_admin_upsert_rfid() -> Any:
    body = request.get_json(silent=True) or {}
    ok, msg = db.upsert_rfid_card(
        uid=str(body.get("uid") or ""),
        name_kk=str(body.get("name_kk") or ""),
        role_kk=str(body.get("role_kk") or "Оқушы"),
        grade=str(body.get("grade") or "10-А"),
        authorized=bool(body.get("authorized", True)),
    )
    if ok:
        db.add_log("Админ панель", "rfid_upsert", msg, "", "success")
        return jsonify(ok=True, message=msg, rfid_cards=db.list_rfid_cards())
    return jsonify(ok=False, error=msg), 400


@app.delete("/api/admin/rfid/<int:card_id>")
@admin_required
def api_admin_delete_rfid(card_id: int) -> Any:
    db.delete_rfid_card(card_id)
    return jsonify(ok=True, rfid_cards=db.list_rfid_cards())


@app.post("/api/admin/faces/enroll")
@admin_required
def api_admin_enroll_face() -> Any:
    import cv2
    import numpy as np

    name_kk = ""
    role_kk = "Оқушы / Мұғалім"
    gender = "m"
    img_bytes = b""

    if request.files:
        name_kk = str(request.form.get("name_kk") or "").strip()
        role_kk = str(request.form.get("role_kk") or "Оқушы / Мұғалім").strip()
        gender = str(request.form.get("gender") or "m").strip()
        if "photo" in request.files:
            img_bytes = request.files["photo"].read()
    else:
        body = request.get_json(silent=True) or {}
        name_kk = str(body.get("name_kk") or "").strip()
        role_kk = str(body.get("role_kk") or "Оқушы / Мұғалім").strip()
        gender = str(body.get("gender") or "m").strip()
        b64 = str(body.get("image_base64") or "")
        if "," in b64:
            b64 = b64.split(",", 1)[1]
        if b64:
            img_bytes = base64.b64decode(b64)

    if not name_kk:
        return jsonify(ok=False, error="Адамның есімін енгізіңіз"), 400
    if not img_bytes:
        return jsonify(ok=False, error="Камера суреті немесе файл берілмеді"), 400

    bgr = cv2.imdecode(np.frombuffer(img_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
    if bgr is None:
        return jsonify(ok=False, error="Сурет форматы оқылмады"), 400

    slug = re.sub(r"[^a-z0-9]+", "_", name_kk.lower()).strip("_") or f"person_{int(time.time())}"
    person_key = f"{slug}_{int(time.time()) % 10000}"
    ok, msg, saved_path = garage_hw.face_matcher.enroll_from_bgr(bgr, person_key)
    if not ok or saved_path is None:
        return jsonify(ok=False, error=msg), 400

    row = db.upsert_face(person_key, name_kk, role_kk, gender, saved_path.name)
    count = garage_hw.sync_faces(db.list_faces())
    db.add_log("Админ панель · Face ID", "face_enroll", f"Face ID тіркелді: {name_kk}", f"Барлығы: {count}", "success")
    return jsonify(ok=True, message=f"{name_kk} Face ID базасына қосылды!", face=row, faces=db.list_faces())


@app.get("/api/admin/faces/<int:face_id>/photo")
def api_face_photo(face_id: int) -> Any:
    for f in db.list_faces():
        if f["id"] == face_id:
            p = FACES_DIR / pathlib.Path(f["photo_path"]).name
            if p.exists():
                return send_file(p, mimetype="image/jpeg")
    abort(404)


@app.delete("/api/admin/faces/<int:face_id>")
@admin_required
def api_admin_delete_face(face_id: int) -> Any:
    fname = db.delete_face(face_id)
    if fname:
        p = FACES_DIR / pathlib.Path(fname).name
        if p.exists():
            try:
                p.unlink()
            except Exception:
                pass
    garage_hw.sync_faces(db.list_faces())
    return jsonify(ok=True, faces=db.list_faces())


@app.post("/api/admin/users/<int:user_id>/role")
@admin_required
def api_admin_user_role(user_id: int) -> Any:
    body = request.get_json(silent=True) or {}
    role = str(body.get("role") or "student")
    if not db.set_user_role(user_id, role):
        return jsonify(ok=False, error="Рөл қате"), 400
    return jsonify(ok=True, users=db.list_users())


@app.delete("/api/admin/users/<int:user_id>")
@admin_required
def api_admin_delete_user(user_id: int) -> Any:
    admin = _current_user()
    assert admin is not None
    ok, msg = db.delete_user(user_id, acting_admin_id=admin["id"])
    if not ok:
        return jsonify(ok=False, error=msg), 400
    return jsonify(ok=True, message=msg, users=db.list_users())


@app.post("/api/admin/settings")
@admin_required
def api_admin_settings() -> Any:
    body = request.get_json(silent=True) or {}
    if "tts_voice" in body and body["tts_voice"] in SUPPORTED_VOICES:
        db.set_setting("tts_voice", body["tts_voice"])
    if "auto_voice_events" in body:
        db.set_setting("auto_voice_events", "true" if body["auto_voice_events"] else "false")
    if "gemini_tts_enabled" in body:
        db.set_setting("gemini_tts_enabled", "true" if body["gemini_tts_enabled"] else "false")
    settings = db.get_settings()
    return jsonify(ok=True, settings=settings, ai=ai_service.get_status(settings.get("tts_voice", "Leda")))


@app.post("/api/local/api-key")
def api_local_save_api_key() -> Any:
    if request.remote_addr not in ("127.0.0.1", "::1", "localhost"):
        return jsonify(ok=False, error="Тек жергілікті компьютерден (127.0.0.1) рұқсат етілген"), 403
    body = request.get_json(silent=True) or {}
    ok, msg = ai_service.save_api_key_to_env(str(body.get("api_key") or ""))
    if not ok:
        return jsonify(ok=False, error=msg), 400
    db.add_log("API Кілт Терминалы", "api_key_saved", "GEMINI_API_KEY жергілікті .env файлына сақталды", "", "success")
    return jsonify(ok=True, message=msg, ai=ai_service.get_status(_current_voice()))


@app.post("/api/admin/api-key")
@admin_required
def api_admin_save_api_key() -> Any:
    if request.remote_addr not in ("127.0.0.1", "::1", "localhost"):
        return jsonify(ok=False, error="API кілтті тек жергілікті компьютерден (127.0.0.1) сақтауға болады"), 403
    body = request.get_json(silent=True) or {}
    ok, msg = ai_service.save_api_key_to_env(str(body.get("api_key") or ""))
    if not ok:
        return jsonify(ok=False, error=msg), 400
    db.add_log("Админ панель · AI", "api_key_saved", "GEMINI_API_KEY .env файлына сақталды", "", "success")
    return jsonify(ok=True, message=msg, ai=ai_service.get_status(_current_voice()))


@app.post("/api/admin/logs/clear")
@admin_required
def api_admin_clear_logs() -> Any:
    db.clear_logs()
    return jsonify(ok=True)


# ---------------- AYU Gemini AI Endpoints (`gemini-3.5-flash-lite` + `gemini-3.8-flash-tts`) ----------------

@app.get("/api/ai/status")
def api_ai_status() -> Any:
    ai_service.reload_env()
    return jsonify(ok=True, **ai_service.get_status(_current_voice()))


@app.post("/api/ai/voice-select")
def api_ai_voice_select() -> Any:
    body = request.get_json(silent=True) or {}
    voice = str(body.get("voice") or "Leda")
    if voice not in SUPPORTED_VOICES:
        return jsonify(ok=False, error="Қолдау көрсетілетін дауыстар: Leda, Puck"), 400
    db.set_setting("tts_voice", voice)
    return jsonify(ok=True, voice=voice)


@app.post("/api/ai/chat")
def api_ai_chat() -> Any:
    body = request.get_json(silent=True) or {}
    message = str(body.get("message") or "").strip()
    prev_id = body.get("previous_interaction_id")
    want_tts = bool(body.get("speak", True))
    voice = str(body.get("voice") or _current_voice())

    ctx = _build_live_ai_context()

    res = ai_service.chat_text(
        message=message,
        live_context=ctx,
        previous_interaction_id=prev_id,
    )
    if not res.get("ok"):
        return jsonify(res), 400

    audio_url = None
    tts_error = None
    if want_tts and res.get("reply"):
        ok_tts, wav_path, tts_msg = ai_service.synthesize_tts(res["reply"], voice=voice)
        if ok_tts and wav_path is not None:
            audio_url = f"/api/ai/tts-stream/{wav_path.name}"
        else:
            tts_error = tts_msg

    res["audio_url"] = audio_url
    res["voice"] = voice
    if tts_error:
        res["tts_warning"] = tts_error
    return jsonify(res)


_voice_recognition_lock = threading.Lock()


@app.post("/api/voice-control/recognize")
def api_voice_control_recognize() -> Any:
    if request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
        abort(404)
    origin = request.headers.get("Origin")
    if urlsplit(request.host_url).hostname not in {"127.0.0.1", "localhost", "::1"}:
        abort(403)
    if origin and origin != request.host_url.rstrip("/"):
        abort(403)
    if (request.content_length or 0) > 900_000:
        return jsonify(ok=False, error="Пәрмен жазбасы тым ұзақ."), 413
    clip = request.files.get("audio")
    mode = request.form.get("mode")
    if clip is None or mode not in ("wake", "single", "rule"):
        return jsonify(ok=False, error="Микрофон жазбасы табылмады."), 400
    audio = clip.read(865_000)
    if not valid_microphone_wav(audio):
        return jsonify(ok=False, error="Қысқа микрофон жазбасын қайта айтып көріңіз."), 400
    if not _voice_recognition_lock.acquire(blocking=False):
        return jsonify(ok=False, error="Алдыңғы пәрмен әлі өңделіп жатыр."), 429
    try:
        transcript, proposed = ai_service.recognize_control_audio(audio)
    except Exception as error:
        app.logger.warning("Voice recognition error (%s)", type(error).__name__)
        return jsonify(ok=False, error="Gemini дыбысты өңдей алмады. Байланыс пен API күйін тексеріңіз."), 503
    finally:
        _voice_recognition_lock.release()
    if mode == "rule":
        rule = parse_timed_rule(transcript)
        return jsonify(ok=True, transcript=transcript, rule=rule.as_dict() if rule else None)
    command, status = validate_intent(transcript, proposed, wake_required=mode == "wake")
    return jsonify(ok=True, transcript=transcript, command=command, status=status)


@app.post("/api/voice-control/rule")
def api_timed_voice_rule() -> Any:
    if request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
        abort(404)
    origin = request.headers.get("Origin")
    if urlsplit(request.host_url).hostname not in {"127.0.0.1", "localhost", "::1"}:
        abort(403)
    if origin and origin != request.host_url.rstrip("/"):
        abort(403)
    body = request.get_json(silent=True) or {}
    if body.get("action") == "stop":
        timed_devices.stop()
        return jsonify(ok=True, rule=timed_devices.snapshot())
    rule = make_rule(body.get("device"), body.get("interval"), body.get("duration"))
    if not rule:
        return jsonify(ok=False, error="Уақыттық пәрменді қайта айтыңыз."), 400
    ok, error = timed_devices.start(rule)
    return jsonify(ok=ok, error=error, rule=timed_devices.snapshot()), 202 if ok else 409


@app.post("/api/ai/voice-chat")
def api_ai_voice_chat() -> Any:
    if "audio" not in request.files:
        return jsonify(ok=False, error="Аудио жазба табылмады"), 400
    f = request.files["audio"]
    audio_bytes = f.read(2_000_001)
    if not audio_bytes or len(audio_bytes) > 2_000_000:
        return jsonify(ok=False, error="Қысқа сұрақты немесе бір пәрменді қайта айтыңыз."), 400
    mime_type = f.mimetype or "audio/wav"
    prev_id = request.form.get("previous_interaction_id") or None
    voice = request.form.get("voice") or _current_voice()

    res = ai_service.chat_voice_audio(
        audio_bytes=audio_bytes,
        mime_type=mime_type,
        live_context=_build_live_ai_context(),
        previous_interaction_id=prev_id,
    )
    if not res.get("ok"):
        return jsonify(res), 400


    transcript = res.get("transcript") or ""
    proposed = res.get("command")
    if not transcript:
        return jsonify(ok=False, error="Дауыс анық естілмеді. Қайта айтып көріңіз."), 422
    origin = request.headers.get("Origin")
    local = (
        request.remote_addr in ("127.0.0.1", "::1", "::ffff:127.0.0.1")
        and urlsplit(request.host_url).hostname in {"127.0.0.1", "localhost", "::1"}
        and (not origin or origin == request.host_url.rstrip("/"))
    )
    if proposed and proposed != "none":
        command, _ = validate_intent(transcript, proposed, wake_required=False) if isinstance(proposed, str) else (None, "unclear")
        if command and local:
            return jsonify(ok=True, transcript=transcript, command=command, interaction_id=prev_id)
        res["reply"] = "Пәрменді ноутбуктен бір әрекетке бөліп, анық айтып көріңіз."
        res["interaction_id"] = prev_id

    if not res.get("reply"):
        return jsonify(ok=False, error="Аю бос жауап алды. Сұрағыңызды қайта айтып көріңіз."), 422
    res["command"] = None
    res["audio_url"] = None
    speak = request.form.get("speak")
    if speak != "0":
        ok_tts, wav_path, _ = ai_service.synthesize_tts(res["reply"], voice=voice, presentation=local and speak == "1")
        if ok_tts and wav_path is not None:
            res["audio_url"] = f"/api/ai/tts-stream/{wav_path.name}"
        elif speak == "1":
            res["tts_warning"] = "Gemini жауап мәтінін берді, дауыс ойнатылмады."
    res["voice"] = voice
    return jsonify(res)


@app.post("/api/ai/video-check")
def api_ai_video_check() -> Any:
    if "media" not in request.files:
        return jsonify(ok=False, error="Тексерілетін видео немесе аудио файлды таңдаңыз"), 400
    f = request.files["media"]
    data = f.read()
    res = ai_service.check_video_audio(
        media_bytes=data,
        filename=f.filename or "lesson.mp4",
        mime_type=f.mimetype or "video/mp4",
    )
    if not res.get("ok"):
        return jsonify(res), 400

    voice = request.form.get("voice") or _current_voice()
    if request.form.get("speak", "1") == "1" and res.get("report"):
        ok_tts, wav_path, _ = ai_service.synthesize_tts(res["report"], voice=voice)
        if ok_tts and wav_path is not None:
            res["audio_url"] = f"/api/ai/tts-stream/{wav_path.name}"
    return jsonify(res)


@app.post("/api/ai/tts")
def api_ai_tts() -> Any:
    body = request.get_json(silent=True) or {}
    text = str(body.get("text") or "").strip()
    voice = str(body.get("voice") or _current_voice())
    ok, wav_path, msg = ai_service.synthesize_tts(text, voice=voice)
    if not ok or wav_path is None:
        return jsonify(ok=False, error=msg), 400
    return jsonify(ok=True, voice=voice, model="gemini-3.8-flash-tts", cached=(msg == "cached"), audio_url=f"/api/ai/tts-stream/{wav_path.name}")


_presentation_voice_lock = threading.Lock()


@app.get("/api/presentation/jokes")
def api_presentation_jokes() -> Any:
    if request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
        abort(404)
    return jsonify({key: {"text": line, "voice": voice} for key, (voice, style, line) in PRESENTATION_VOICE_LINES.items()})


@app.post("/api/presentation/voice")
def api_presentation_voice() -> Any:
    if request.remote_addr not in ("127.0.0.1", "::1", "::ffff:127.0.0.1"):
        abort(404)
    body = request.get_json(silent=True) or {}
    event = str(body.get("event") or "")
    script = PRESENTATION_VOICE_LINES.get(event)
    if not script or body.get("enabled") is not True:
        return jsonify(ok=False, error="Дауыс репликасы табылмады."), 400
    voice, style, line = script
    label = str(body.get("label") or "").strip()
    if event == "control_rule_started":
        parameters = body.get("rule")
        rule = make_rule(parameters.get("device"), parameters.get("interval"), parameters.get("duration")) if isinstance(parameters, dict) else None
        if rule is None:
            return jsonify(ok=False, error="Уақыттық пәрмен жарамсыз."), 400
        label = DEVICES[rule.device][0]
        line = (f"Жарайды! {label} әр {rule.interval} секунд сайын жанып-сөнеді. "
                f"Сынақ {rule.duration} секундқа созылады.")
    if event == "control_soil_value":
        number = body.get("value")
        if type(number) is not int or not 0 <= number <= 100:
            return jsonify(ok=False, error="Ылғал көрсеткіші жарамсыз."), 400
        line = f"Топырақ ылғалы — {number} пайыз."
    if event in PRESENTATION_LABEL_LINES and 1 <= len(label) <= 45 and all(
        char.isalnum() or char in " -’'" for char in label
    ):
        line = PRESENTATION_LABEL_LINES[event].format(label=label)
    with _presentation_voice_lock:
        ok, path, message = ai_service.synthesize_tts(line, voice, style=style, presentation=True)
    if not ok or path is None:
        return jsonify(ok=False, error=message), 503
    return jsonify(ok=True, text=line, voice=voice, cached=message == "cached", audio_url=f"/api/ai/tts-stream/{path.name}")


@app.post("/api/ai/verify")
def api_ai_verify() -> Any:
    body = request.get_json(silent=True) or {}
    voice = str(body.get("voice") or _current_voice())
    res = ai_service.verify_live_models(voice=voice, live_context=_build_live_ai_context())
    if not res.get("ok"):
        return jsonify(res), 400
    return jsonify(res)


@app.get("/api/ai/tts-stream/<path:filename>")
def api_ai_tts_stream(filename: str) -> Any:
    safe_name = pathlib.Path(filename).name
    target = TTS_CACHE_DIR / safe_name
    if not target.is_file():
        abort(404)
    return send_file(target, mimetype="audio/wav")


if __name__ == "__main__":
    print("=" * 72)
    print("  SchoolMind v12.0 — Smart School + Ақылды Көлікжай + QR/ЭЦҚ Сынып + AYU AI")
    print("  Жергілікті сайт:      http://127.0.0.1:5000")
    print("  Тексеру блогы:        http://127.0.0.1:5000/#verify")
    print("  Ақылды Сынып (QR):    http://127.0.0.1:5000/#smart-class")
    print("  Атаулы аккаунттар:    instance/phone_credentials.json")
    print("=" * 72)
    classroom_bridge.start()
    app.run(host="0.0.0.0", port=5000, debug=False, threaded=True)

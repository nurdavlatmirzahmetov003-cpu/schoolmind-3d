"""Board #1 Driver v12.0: Smart School (Arduino Uno #1 — Top-20 Smart Features, Role Counters & Consequence Alerts).

100% compatible with BOTH:
1. The original pre-flashed `SmartSchool_Arduino.ino` (`9600 baud` JSON without reflashing)
2. The upgraded `SmartSchool_Uno1.ino` (`rfid_seq` multi-tap, `LCD:...`, `LOCKDOWN_ON/OFF`, `RESET_COUNTS`)

Core Features:
- 3 Role Cards (`44 12 4E 7B` = Оқушы, `24 C5 4D 7B` = Мұғалім, `5B 40 AC 55` = Ата-ана) + Multi-Tap Cumulative Occupancy Counter
- Soil Moisture Drop Warning (`< 50%`) + Consequence & Water Volume (`ml`) Tracker
- Classroom High Noise Siren Alarm (`sound == 0`) + 3-Tier Escalating Noise Strike Counter
- Smart Eco-Lighting (`LDR A0 > 500`) + Saved Energy (`Вт·сағ`) Counter
- HC-SR04 Parktronic Collision Radar (`< 15 cm` opens gate, `< 6 cm` collision danger alert)
- «ӨТУГЕ БОЛМАЙДЫ» Security Lockdown Mode & Lesson/Break Smart Bell Modes
- Real-Time School Comfort & Safety Index (`0–100%`)
"""
from __future__ import annotations

import collections
import json
import threading
import time
from typing import Any, Callable, Optional

try:
    import serial
    import serial.tools.list_ports
except ImportError:  # pragma: no cover
    serial = None  # type: ignore


KNOWN_ARDUINO_VIDS = {0x2341, 0x2A03, 0x1A86, 0x0403, 0x10C4}
ARDUINO_KEYWORDS = ("arduino", "ch340", "ch341", "usb-serial", "usb serial", "ftdi", "cp210")

ALLOWED_SCHOOL_COMMANDS = {
    "SERVO_OPEN",
    "SERVO_CLOSE",
    "RELAY_ON",
    "RELAY_OFF",
    "LOCKDOWN_ON",
    "LOCKDOWN_OFF",
    "RESET_COUNTS",
    "WORK_START",
    "WORK_STOP",
    "NOISE_LED_TEST",
    "DEMO_IDLE",
    "DEMO_MANUAL",
    "WHITE_LED_ON",
    "WHITE_LED_OFF",
    "DISPLAY_ON",
    "DISPLAY_OFF",
    "DEMO_DISTANCE",
    "DEMO_POST_AUTO",
    "DEMO_POST_CAMERA",
    "POST_CAMERA_OPEN",
    "DEMO_RFID",
    "DEMO_CARD_STUDENT",
    "DEMO_CARD_TEACHER",
    "DEMO_CARD_PARENT",
    "DEMO_SOUND",
    "DEMO_LIGHT",
    "DEMO_SOIL",
    "DEMO_KEEPALIVE",
    "VEHICLE_APPROACH",
}


def list_serial_ports() -> list[dict[str, Any]]:
    """Return all available COM ports with Arduino detection hints."""
    if serial is None:
        return []
    result = []
    for p in serial.tools.list_ports.comports():
        desc = f"{p.description or ''} {p.manufacturer or ''}".strip()
        is_arduino = (getattr(p, "vid", None) in KNOWN_ARDUINO_VIDS) or any(
            k in desc.lower() for k in ARDUINO_KEYWORDS
        )
        result.append(
            {
                "device": p.device,
                "description": p.description or p.device,
                "manufacturer": p.manufacturer or "",
                "is_arduino": bool(is_arduino),
            }
        )
    result.sort(key=lambda item: (not item["is_arduino"], item["device"]))
    return result


DEFAULT_RFID_ROLE_LABELS = {
    "44 12 4E 7B": "Оқушы",
    "24 C5 4D 7B": "Мұғалім",
    "5B 40 AC 55": "Ата-ана",
}


def _classify_role_code(role_kk: str, name_kk: str, uid: str) -> str:
    combined = f"{role_kk} {name_kk}".lower()
    if uid == "24 C5 4D 7B" or any(w in combined for w in ("мұғалім", "ұстаз", "teacher", "mugalim")):
        return "teacher"
    if uid == "5B 40 AC 55" or any(w in combined for w in ("ата-ана", "ата ана", "қонақ", "parent", "ata-ana")):
        return "parent"
    return "student"


class SmartSchoolController:
    """Thread-safe manager for Arduino Uno #1 (Smart School) + Top-20 Smart Functions."""

    def __init__(
        self,
        uid_resolver: Optional[Callable[[str, str], dict[str, Any]]] = None,
        on_event: Optional[Callable[[str, dict[str, Any]], None]] = None,
    ) -> None:
        self._lock = threading.Lock()
        self._ser: Any = None
        self._uid_resolver = uid_resolver
        self._on_event = on_event
        self._running = True
        self._red_pulse_until = 0.0
        self._sim_timer_until: dict[str, float] = {}
        self._serial_logs: collections.deque[dict[str, str]] = collections.deque(maxlen=80)

        self.state: dict[str, Any] = {
            "connected": False,
            "mode": "disconnected",  # "hardware" | "virtual" | "disconnected"
            "port": None,
            "baud": 9600,
            "work_enabled": None,
            "demo_mode": None,
            "gate_seq": 0,
            "noise_seq": 0,
            "distance": None,
            "light": None,
            "moisture": None,
            "soil_raw": None,
            "rfid_seq": None,
            "sound": None,  # 0 = noise detected (LOW), 1 = quiet (HIGH)
            "relay": False,
            "servo": 0,
            "white_led": False,  # D7: ON when light > 500
            "lcd_on": None,
            "noise_detected": False,
            "red_led": False,    # D5: latch, lockdown or LED self-test
            "green_led": True,   # D6: ON when red_led is OFF
            "parking_near": False,
            "parking_danger": False,
            "last_student": None,
            "last_student_kk": None,
            "last_student_role": None,
            "last_role_code": None,
            "last_uid": None,
            "access_granted": None,
            "lcd_line1": "SMART SCHOOL v12",
            "lcd_line2": "O:0 M:0 A:0",
            "cafeteria_people": 0,
            "cafeteria_camera_on": False,
            # Top-20 Smart School Counters & Intelligence Metrics
            "counts": {
                "students": 0,
                "teachers": 0,
                "parents": 0,
                "total": 0,
                "denied": 0,
            },
            "lockdown_active": False,
            "bell_mode": "lesson",  # "lesson" | "break"
            "noise_strikes": 0,
            "siren_seq": 0,
            "siren_kind": None,
            "pump_cycles": 0,
            "water_ml": 0,
            "eco_wh_saved": 14.5,
            "comfort_index": 98,
            "active_alerts": [],
            "last_seen": None,
            "error": None,
            "event_seq": 0,
            "last_event": None,
        }

        self._prev_uid: str = ""
        self._prev_rfid_seq: Optional[int] = None
        self._consecutive_denied: int = 0
        self._prev_relay: Optional[bool] = None
        self._prev_servo: Optional[int] = None
        self._prev_white_led: Optional[bool] = None
        self._prev_moisture_low: bool = False
        self._prev_parking_danger: bool = False
        self._prev_noise_alert: float = 0.0

        threading.Thread(target=self._reader_loop, daemon=True, name="SmartSchoolSerial").start()

    def _log_serial(self, direction: str, text: str) -> None:
        self._serial_logs.append(
            {
                "ts": time.strftime("%H:%M:%S"),
                "dir": direction,
                "text": text[:260],
            }
        )

    def _emit(self, event_type: str, payload: dict[str, Any]) -> None:
        if self._on_event:
            threading.Thread(
                target=self._on_event,
                args=(event_type, payload),
                daemon=True,
            ).start()

    def _recompute_alerts_and_comfort_locked(self) -> None:
        alerts: list[dict[str, str]] = []
        score = 100

        if self.state["lockdown_active"]:
            alerts.append(
                {
                    "id": "lockdown",
                    "level": "danger",
                    "title": "🚨 ӨТУГЕ БОЛМАЙДЫ · Қауіпсіздік бұғаты қосулы!",
                    "detail": "Барлық шлагбаум мен қақпа жабылды (Мұғалім картасымен немесе Админмен ашылады).",
                }
            )
            score -= 25

        moist = self.state.get("moisture")
        if moist is not None and int(moist) < 50:
            alerts.append(
                {
                    "id": "moisture_low",
                    "level": "warn",
                    "title": f"🌱 ЫЛҒАЛ ЕСКЕРТУІ: Топырақ құрғады ({moist}% < 50%)",
                    "detail": "Өсімдік солып қалмауы үшін D4 релесі мен 5V су сорғысы автоматты іске қосылды.",
                }
            )
            score -= 10

        if self.state.get("red_led") and not self.state["lockdown_active"]:
            alerts.append(
                {
                    "id": "noise_high",
                    "level": "danger",
                    "title": f"🔊 ШУ ДАБЫЛЫ (#{self.state['noise_strikes']}): Тынышталыңыздар!",
                    "detail": "Сыныпта дыбыс деңгейі шектен асты — сабақ зейінін сақтау үшін қызыл шам мен дабыл қосылды.",
                }
            )
            score -= 16

        if self.state.get("white_led"):
            alerts.append(
                {
                    "id": "dark_lights",
                    "level": "info",
                    "title": f"💡 АҚЫЛДЫ ЖАРЫҚ ҚОСУЛЫ (LDR A0={self.state.get('light')})",
                    "detail": "Күн қарайғандықтан оқушылардың көзін қорғау үшін D7 жарығы автоматты жанды.",
                }
            )

        dist = self.state.get("distance")
        if dist is not None and float(dist) < 6:
            alerts.append(
                {
                    "id": "park_danger",
                    "level": "danger",
                    "title": f"⚠️ ПАРКТРОНИК ДАБЫЛЫ: Кедергі тым жақын ({dist} см)!",
                    "detail": "Соқтығысуды болдырмау үшін көлікті дереу тоқтатыңыз!",
                }
            )
            score -= 12

        self.state["active_alerts"] = alerts
        self.state["comfort_index"] = max(40, min(100, score))

    def connect(self, port: str, baud: int = 9600) -> tuple[bool, str]:
        if serial is None:
            return False, "pyserial кітапханасы орнатылмаған (pip install pyserial)"
        port = (port or "").strip()
        if not port:
            return False, "COM порт таңдалмады"

        try:
            with self._lock:
                if self._ser and getattr(self._ser, "is_open", False):
                    try:
                        self._ser.close()
                    except Exception:
                        pass
                self._ser = None

            conn = serial.Serial(port, int(baud), timeout=1.0)
            time.sleep(2.0)
            with self._lock:
                self._ser = conn
                self._prev_uid = ""
                self._prev_rfid_seq = None
                self.state.update(
                    {
                        "connected": True,
                        "mode": "hardware",
                        "port": port,
                        "baud": int(baud),
                        "work_enabled": None,
                        "error": None,
                        "lcd_line1": "SMART SCHOOL v12",
                        "lcd_line2": self._counts_lcd_line_locked(),
                    }
                )
                self._log_serial("SYS", f"Arduino Uno #1 қосылды: {port} @ {baud} baud")

            self._emit("school_connected", {"port": port, "baud": int(baud)})
            return True, port
        except Exception as exc:
            err_msg = str(exc)
            with self._lock:
                self.state.update(
                    {
                        "connected": False,
                        "mode": "disconnected",
                        "error": err_msg,
                    }
                )
                self._log_serial("ERR", f"Қосылу қатесі ({port}): {err_msg}")
            return False, err_msg

    def disconnect(self) -> None:
        with self._lock:
            if self._ser and getattr(self._ser, "is_open", False):
                if self.state.get("work_enabled"):
                    try:
                        self._ser.write(b"WORK_STOP\n")
                    except Exception:
                        pass
                try:
                    self._ser.close()
                except Exception:
                    pass
            self._ser = None
            old_port = self.state.get("port")
            self.state.update(
                {
                    "connected": False,
                    "mode": "disconnected",
                    "port": None,
                    "work_enabled": None,
                }
            )
            self._log_serial("SYS", f"Arduino Uno #1 ажыратылды ({old_port or 'COM'})")

    def _counts_lcd_line_locked(self) -> str:
        c = self.state["counts"]
        return f"O:{c['students']} M:{c['teachers']} A:{c['parents']}"[:16]

    def reset_last_rfid(self) -> None:
        """Allow re-triggering the exact same physical RFID card immediately on legacy firmware."""
        with self._lock:
            self._prev_uid = ""
            self.state["last_uid"] = None
            self.state["last_student"] = None
            self.state["last_student_kk"] = None
            self.state["access_granted"] = None
            self.state["lcd_line1"] = "KARTA KUTUDE..."
            self.state["lcd_line2"] = self._counts_lcd_line_locked()

    def reset_occupancy_counts(self) -> dict[str, Any]:
        with self._lock:
            self.state["counts"] = {"students": 0, "teachers": 0, "parents": 0, "total": 0, "denied": 0}
            self.state["noise_strikes"] = 0
            self._prev_uid = ""
            self._consecutive_denied = 0
            self.state["lcd_line1"] = "SANAGYSH NOL!"
            self.state["lcd_line2"] = "O:0 M:0 A:0"
            self._recompute_alerts_and_comfort_locked()
            ser = self._ser
        if ser and getattr(ser, "is_open", False):
            try:
                ser.write(b"RESET_COUNTS\n")
            except Exception:
                pass
        return self.get_snapshot()

    def adjust_occupancy(self, role_code: str, delta: int = -1) -> dict[str, Any]:
        key_map = {"student": "students", "teacher": "teachers", "parent": "parents"}
        k = key_map.get(role_code, "students")
        with self._lock:
            c = self.state["counts"]
            c[k] = max(0, int(c[k]) + int(delta))
            c["total"] = c["students"] + c["teachers"] + c["parents"]
            self.state["lcd_line2"] = self._counts_lcd_line_locked()
        return self.get_snapshot()

    def set_lockdown(self, active: bool, reason: str = "Админ командасы") -> dict[str, Any]:
        with self._lock:
            self.state["lockdown_active"] = bool(active)
            if active:
                self.state["servo"] = 0
                self.state["red_led"] = True
                self.state["green_led"] = False
                self.state["lcd_line1"] = "OTUGE BOLMAYDY!"
                self.state["lcd_line2"] = "QAUIPSIZDIK!"
                self.state["siren_seq"] += 1
                self.state["siren_kind"] = "lockdown"
            else:
                self.state["red_led"] = False
                self.state["green_led"] = True
                self.state["lcd_line1"] = "MEKTЕP ASHYQ"
                self.state["lcd_line2"] = self._counts_lcd_line_locked()
            self.state["event_seq"] += 1
            ev = {"type": "lockdown_changed", "active": bool(active), "reason": reason, "ts": time.strftime("%H:%M:%S")}
            self.state["last_event"] = ev
            self._recompute_alerts_and_comfort_locked()
            ser = self._ser

        if ser and getattr(ser, "is_open", False):
            try:
                ser.write((("LOCKDOWN_ON" if active else "LOCKDOWN_OFF") + "\n").encode("utf-8"))
            except Exception:
                pass
        self._emit("lockdown_changed", ev)
        return self.get_snapshot()

    def set_bell_mode(self, mode: str) -> dict[str, Any]:
        clean = "break" if mode == "break" else "lesson"
        with self._lock:
            self.state["bell_mode"] = clean
            if clean == "lesson":
                self.state["servo"] = 0
                self.state["lcd_line1"] = "SABAQ BASTALDY!"
            else:
                self.state["lcd_line1"] = "UZILIS UAQYTY!"
            self.state["lcd_line2"] = self._counts_lcd_line_locked()
            self.state["event_seq"] += 1
            ev = {"type": "bell_changed", "bell_mode": clean, "counts": dict(self.state["counts"]), "ts": time.strftime("%H:%M:%S")}
            self.state["last_event"] = ev
        self._emit("bell_changed", ev)
        return self.get_snapshot()

    def send_command(self, cmd: str, allow_virtual: bool = True) -> tuple[bool, str]:
        cmd = (cmd or "").strip().upper()
        if cmd not in ALLOWED_SCHOOL_COMMANDS:
            return False, f"Рұқсат етілмеген команда: {cmd}"

        if cmd in {"SERVO_OPEN", "DEMO_POST_AUTO", "DEMO_POST_CAMERA", "POST_CAMERA_OPEN"} and self.state.get("lockdown_active"):
            return False, "«ӨТУГЕ БОЛМАЙДЫ» қауіпсіздік бұғаты қосулы! Алдымен бұғатты ашыңыз."

        with self._lock:
            ser = self._ser
            is_hw = bool(ser and getattr(ser, "is_open", False))
            work_enabled = self.state["work_enabled"]
            demo_mode = self.state["demo_mode"]

        if cmd.startswith("DEMO_CARD_") and (not is_hw or not work_enabled or demo_mode != "rfid"):
            return False, "Алдымен карта сынағын іске қосыңыз."
        if cmd in {"WHITE_LED_ON", "WHITE_LED_OFF", "DISPLAY_ON", "DISPLAY_OFF"}:
            if not is_hw or demo_mode != "manual":
                return False, "Алдымен Arduino-да қолмен басқару режимін қосыңыз."

        if cmd.startswith("DEMO_") or cmd in ("WORK_START", "WORK_STOP", "NOISE_LED_TEST"):
            if not is_hw or work_enabled is None:
                return False, "Жұмыс режимі үшін жаңартылған мектеп тақшасын қосыңыз"
        elif is_hw and work_enabled is False and cmd != "RELAY_OFF":
            return False, "Алдымен мектептің «Жұмысты бастау» батырмасын басыңыз"

        if is_hw:
            try:
                ser.write((cmd + "\n").encode("utf-8"))
                with self._lock:
                    self._log_serial("TX", cmd)
                    if cmd == "RELAY_OFF":
                        self.state["relay"] = False
                    self._recompute_alerts_and_comfort_locked()
                if cmd != "DEMO_KEEPALIVE":
                    self._emit("school_command", {"command": cmd, "mode": "hardware"})
                return True, f"Arduino Uno #1 командасы жіберілді: {cmd}"
            except Exception as exc:
                return False, str(exc)

        if not allow_virtual or cmd == "VEHICLE_APPROACH":
            return False, "Алдымен Smart School COM портына қосылыңыз"

        now = time.time()
        with self._lock:
            if self.state["mode"] == "disconnected":
                self.state["mode"] = "virtual"
            if cmd == "SERVO_OPEN":
                self.state["servo"] = 90
                self._sim_timer_until["servo_close"] = now + 3.5
            elif cmd == "SERVO_CLOSE":
                self.state["servo"] = 0
                self._sim_timer_until.pop("servo_close", None)
            elif cmd == "RELAY_ON":
                self.state["relay"] = True
                self.state["pump_cycles"] += 1
                self.state["water_ml"] += 120
                self._sim_timer_until["relay_off"] = now + 3.2
            elif cmd == "RELAY_OFF":
                self.state["relay"] = False
                self._sim_timer_until.pop("relay_off", None)
            self.state["last_seen"] = time.strftime("%H:%M:%S")
            self._log_serial("SIM-TX", f"{cmd} (Виртуалды 3D тест)")
            self._recompute_alerts_and_comfort_locked()

        self._emit("school_command", {"command": cmd, "mode": "virtual"})
        return True, f"Орындалды: {cmd}"

    def set_cafeteria_status(self, people_count: int, camera_on: bool = True) -> None:
        with self._lock:
            self.state["cafeteria_people"] = max(0, int(people_count))
            self.state["cafeteria_camera_on"] = bool(camera_on)

    def simulate_telemetry(self, preset: str, custom: Optional[dict[str, Any]] = None) -> dict[str, Any]:
        """Trigger realistic virtual sensor scenarios matching SmartSchool_Uno1.ino."""
        now = time.time()
        custom = custom or {}
        next_seq = (self._prev_rfid_seq or 0) + 1
        payload: dict[str, Any] = {
            "distance": self.state.get("distance") if self.state.get("distance") is not None else 42,
            "light": self.state.get("light") if self.state.get("light") is not None else 140,
            "moisture": self.state.get("moisture") if self.state.get("moisture") is not None else 68,
            "sound": 1,
            "relay": bool(self.state.get("relay", False)),
            "servo": int(self.state.get("servo") or 0),
            "last_student": self.state.get("last_student") or "",
            "last_uid": self.state.get("last_uid") or "",
        }

        if preset in ("rfid_student", "rfid_nurdaulet"):
            self._prev_uid = ""
            payload.update({"last_uid": "44 12 4E 7B", "last_student": "Oqushy", "rfid_seq": next_seq})
        elif preset in ("rfid_teacher", "rfid_aiym"):
            self._prev_uid = ""
            payload.update({"last_uid": "24 C5 4D 7B", "last_student": "Mugalim", "rfid_seq": next_seq})
        elif preset in ("rfid_parent", "rfid_miras"):
            self._prev_uid = ""
            payload.update({"last_uid": "5B 40 AC 55", "last_student": "Ata-ana", "rfid_seq": next_seq})
        elif preset == "rfid_unknown":
            self._prev_uid = ""
            payload.update({"last_uid": "9F E1 08 C2", "last_student": "Unknown", "rfid_seq": next_seq})
        elif preset == "rfid_custom":
            self._prev_uid = ""
            payload.update(
                {
                    "last_uid": str(custom.get("uid", "AA BB CC DD")).upper(),
                    "last_student": str(custom.get("name", "Unknown")),
                    "rfid_seq": next_seq,
                }
            )
        elif preset == "parking_car":
            payload.update({"distance": 10, "servo": 90})
            self._sim_timer_until["servo_close"] = now + 3.5
            self._sim_timer_until["parking_clear"] = now + 3.8
        elif preset == "parking_danger":
            payload.update({"distance": 4, "servo": 90})
            self._sim_timer_until["parking_clear"] = now + 4.0
        elif preset == "parking_clear":
            payload.update({"distance": 48, "servo": 0})
        elif preset == "class_dark":
            payload.update({"light": 880})
        elif preset == "class_bright":
            payload.update({"light": 65})
        elif preset == "class_noise":
            payload.update({"sound": 0})
            self._sim_timer_until["sound_quiet"] = now + 2.6
        elif preset == "garden_dry":
            payload.update({"moisture": 24, "relay": True})
            self._sim_timer_until["relay_off"] = now + 3.6
        elif preset == "garden_wet":
            payload.update({"moisture": 74, "relay": False})

        with self._lock:
            if not self.state["connected"]:
                self.state["mode"] = "virtual"
            self._log_serial("SIM-RX", json.dumps(payload, ensure_ascii=False))

        self._ingest_telemetry(payload, is_hardware=False)
        return self.get_snapshot()

    def _ingest_telemetry(self, data: dict[str, Any], is_hardware: bool = True) -> None:
        now = time.time()
        events_to_fire: list[tuple[str, dict[str, Any]]] = []

        with self._lock:
            if is_hardware:
                self.state["connected"] = True
                self.state["mode"] = "hardware"
                self.state["error"] = None

            distance = data.get("distance", self.state["distance"])
            light = data.get("light", self.state["light"])
            moisture = data.get("moisture", self.state["moisture"])
            sound = data.get("sound", self.state["sound"])
            relay = bool(data.get("relay", self.state["relay"]))
            servo = int(data.get("servo", self.state["servo"] or 0))
            raw_uid = str(data.get("last_uid") or "").strip().upper()
            raw_student = str(data.get("last_student") or "").strip()
            rfid_seq_val = data.get("rfid_seq")
            card_seq_val = data.get("card_seq", rfid_seq_val)
            camera_card = is_hardware and data.get("card_camera") is True

            work_enabled = data.get("work_enabled") if is_hardware else None
            demo_mode = data.get("demo_mode") if is_hardware else None
            scoped = demo_mode not in (None, "all")
            outputs_enabled = work_enabled is not False and (not scoped or demo_mode == "sound")
            if sound == 0 and outputs_enabled:
                self._red_pulse_until = now + 2.4

            noise_detected = outputs_enabled and bool(data.get("noise_detected", sound == 0))
            red_led = bool(data.get("red_led", outputs_enabled and (
                self.state["lockdown_active"] or now < self._red_pulse_until
            )))
            green_led = bool(data.get("green_led", outputs_enabled and not red_led))
            white_led = bool(data.get("white_led", outputs_enabled and light is not None and int(light) > 500))
            parking_near = bool(distance is not None and float(distance) < 15)
            parking_danger = bool(distance is not None and float(distance) < 6)

            if not white_led and light is not None:
                self.state["eco_wh_saved"] = round(float(self.state["eco_wh_saved"]) + 0.05, 2)

            self.state.update(
                {
                    "distance": distance,
                    "work_enabled": work_enabled,
                    "demo_mode": demo_mode,
                    "gate_seq": data.get("gate_seq", 0),
                    "noise_seq": data.get("noise_seq", 0),
                    "light": light,
                    "moisture": moisture,
                    "soil_raw": data.get("soil_raw") if is_hardware else None,
                    "rfid_seq": rfid_seq_val if is_hardware else None,
                    "card_seq": card_seq_val if is_hardware else None,
                    "rfid_version": data.get("rfid_version") if is_hardware else None,
                    "rfid_boot_version": data.get("rfid_boot_version") if is_hardware else None,
                    "rfid_link_ready": data.get("rfid_link_ready") if is_hardware else None,
                    "sound": sound,
                    "noise_detected": noise_detected,
                    "relay": relay,
                    "servo": servo,
                    "white_led": white_led,
                    "lcd_on": data.get("lcd_on") if is_hardware else None,
                    "red_led": red_led,
                    "green_led": green_led,
                    "parking_near": parking_near,
                    "parking_danger": parking_danger,
                    "last_seen": time.strftime("%H:%M:%S"),
                }
            )

            # 1) Detect RFID tap (supports BOTH `rfid_seq` multi-tap AND legacy `raw_uid != _prev_uid`)
            is_new_rfid = False
            if card_seq_val is not None:
                seq_int = int(card_seq_val)
                if self._prev_rfid_seq is None:
                    self._prev_rfid_seq = seq_int
                    if seq_int > 0 and raw_uid:
                        is_new_rfid = True
                elif seq_int < self._prev_rfid_seq:
                    self._prev_rfid_seq = seq_int
                elif seq_int > self._prev_rfid_seq and raw_uid:
                    self._prev_rfid_seq = seq_int
                    is_new_rfid = True
            elif raw_uid and raw_uid != self._prev_uid:
                is_new_rfid = True

            if is_new_rfid and raw_uid:
                self._prev_uid = raw_uid
                resolved = None
                if self._uid_resolver:
                    try:
                        resolved = self._uid_resolver(raw_uid, raw_student)
                    except Exception:
                        resolved = None

                default_role = DEFAULT_RFID_ROLE_LABELS.get(raw_uid)
                granted = bool(resolved.get("authorized")) if resolved is not None else default_role is not None
                if granted:
                    card = resolved or {}
                    role_kk = card.get("role_kk") or default_role or "Оқушы"
                    name_kk = card.get("name_kk") or role_kk
                else:
                    name_kk = "Бөгде карта"
                    role_kk = "Тіркелмеген"

                counts = self.state["counts"]
                role_code = _classify_role_code(role_kk, name_kk, raw_uid) if granted else "denied"

                if granted:
                    self._consecutive_denied = 0
                    if role_code == "teacher":
                        counts["teachers"] += 1
                        role_count = counts["teachers"]
                        if self.state["lockdown_active"] and not camera_card:
                            self.state["lockdown_active"] = False
                    elif role_code == "parent":
                        counts["parents"] += 1
                        role_count = counts["parents"]
                    else:
                        counts["students"] += 1
                        role_count = counts["students"]
                    counts["total"] = counts["students"] + counts["teachers"] + counts["parents"]
                    lcd1 = "ҚОШ КЕЛДІҢІЗ!"
                    lcd2 = {"teacher": "МҰҒАЛІМ", "parent": "АТА-АНА", "student": "ОҚУШЫ"}[role_code]
                else:
                    counts["denied"] += 1
                    self._consecutive_denied += 1
                    role_count = counts["denied"]
                    lcd1 = "BOGDE KARTA!"
                    lcd2 = raw_uid[:16]

                self.state["last_uid"] = raw_uid
                self.state["last_student"] = name_kk
                self.state["last_student_kk"] = name_kk
                self.state["last_student_role"] = role_kk
                self.state["last_role_code"] = role_code
                self.state["access_granted"] = granted
                self.state["lcd_line1"] = lcd1[:16]
                self.state["lcd_line2"] = lcd2[:16]
                self.state["event_seq"] += 1
                ev = {
                    "type": "rfid_scan",
                    "source": "camera_qr" if camera_card else "rc522" if is_hardware else "simulation",
                    "uid": raw_uid,
                    "student": name_kk,
                    "role": role_kk,
                    "role_code": role_code,
                    "role_count": role_count,
                    "counts": dict(counts),
                    "granted": granted,
                    "auto_lockdown": (not camera_card and not granted and self._consecutive_denied >= 2),
                    "ts": self.state["last_seen"],
                }
                self.state["last_event"] = ev
                events_to_fire.append(("rfid_scan", ev))

            # 2) Detect HC-SR04 Parking collision danger (< 6 cm) & normal gate open (< 15 cm)
            if parking_danger and not self._prev_parking_danger:
                self.state["siren_seq"] += 1
                self.state["siren_kind"] = "parktronic"
                self.state["event_seq"] += 1
                ev = {"type": "parking_collision_alert", "distance": distance, "ts": self.state["last_seen"]}
                self.state["last_event"] = ev
                events_to_fire.append(("parking_collision_alert", ev))
            self._prev_parking_danger = parking_danger

            if self._prev_servo is not None and servo >= 45 and self._prev_servo < 45 and not parking_danger:
                self.state["event_seq"] += 1
                ev = {"type": "school_gate_open", "distance": distance, "servo": servo, "ts": self.state["last_seen"]}
                self.state["last_event"] = ev
                events_to_fire.append(("school_gate_open", ev))
            self._prev_servo = servo

            # 3) Detect Soil Moisture Drop (< 50%) & Irrigation Relay Consequence
            is_moist_low = bool(outputs_enabled and moisture is not None and 0 < int(moisture) < 50)
            if outputs_enabled and relay and not self._prev_relay:
                self.state["pump_cycles"] += 1
                self.state["water_ml"] += 120
                self.state["event_seq"] += 1
                ev = {
                    "type": "garden_pump_on",
                    "moisture": moisture,
                    "pump_cycles": self.state["pump_cycles"],
                    "water_ml": self.state["water_ml"],
                    "ts": self.state["last_seen"],
                }
                self.state["last_event"] = ev
                events_to_fire.append(("garden_pump_on", ev))
            elif outputs_enabled and moisture is not None and int(moisture) >= 50 and self._prev_moisture_low:
                self.state["event_seq"] += 1
                ev = {"type": "garden_moisture_ok", "moisture": moisture, "ts": self.state["last_seen"]}
                self.state["last_event"] = ev
                events_to_fire.append(("garden_moisture_ok", ev))
            self._prev_moisture_low = is_moist_low
            self._prev_relay = relay

            # 4) Detect Smart Eco-Lighting transitions (LDR A0 > 500)
            if outputs_enabled and self._prev_white_led is not None and white_led != self._prev_white_led:
                self.state["event_seq"] += 1
                etype = "light_dark_on" if white_led else "light_bright_off"
                ev = {
                    "type": etype,
                    "light": light,
                    "white_led": white_led,
                    "eco_wh_saved": self.state["eco_wh_saved"],
                    "ts": self.state["last_seen"],
                }
                self.state["last_event"] = ev
                events_to_fire.append((etype, ev))
            self._prev_white_led = white_led

            # 5) Detect Classroom High Noise Alarm (`sound == 0`) with Siren & Strike Counter!
            if not scoped and noise_detected and (now - self._prev_noise_alert > 4.5):
                self._prev_noise_alert = now
                self.state["noise_strikes"] += 1
                self.state["siren_seq"] += 1
                self.state["siren_kind"] = "noise"
                self.state["event_seq"] += 1
                ev = {
                    "type": "classroom_noise",
                    "strike": self.state["noise_strikes"],
                    "light": light,
                    "bell_mode": self.state["bell_mode"],
                    "ts": self.state["last_seen"],
                }
                self.state["last_event"] = ev
                events_to_fire.append(("classroom_noise", ev))

            self._recompute_alerts_and_comfort_locked()

        for etype, epayload in events_to_fire:
            if etype == "rfid_scan" and epayload.get("auto_lockdown"):
                self.set_lockdown(True, reason="Бөгде RFID карта 2 рет қатарынан тигізілді")
            self._emit(etype, epayload)

    def _tick_virtual_timers(self) -> None:
        now = time.time()
        recovered_moist = False
        with self._lock:
            if self._red_pulse_until and now >= self._red_pulse_until and self.state.get("red_led"):
                if self.state.get("sound") != 0 and not self.state["lockdown_active"]:
                    self.state["red_led"] = False
                    self.state["green_led"] = True
                    self._recompute_alerts_and_comfort_locked()

            if self.state["mode"] == "virtual":
                if "servo_close" in self._sim_timer_until and now >= self._sim_timer_until["servo_close"]:
                    self._sim_timer_until.pop("servo_close", None)
                    self.state["servo"] = 0
                if "parking_clear" in self._sim_timer_until and now >= self._sim_timer_until["parking_clear"]:
                    self._sim_timer_until.pop("parking_clear", None)
                    self.state["distance"] = 45
                    self.state["parking_near"] = False
                    self.state["parking_danger"] = False
                    self._prev_parking_danger = False
                if "relay_off" in self._sim_timer_until and now >= self._sim_timer_until["relay_off"]:
                    self._sim_timer_until.pop("relay_off", None)
                    self.state["relay"] = False
                    if (self.state.get("moisture") or 0) < 50:
                        self.state["moisture"] = 68
                        self._prev_moisture_low = False
                        recovered_moist = True
                if "sound_quiet" in self._sim_timer_until and now >= self._sim_timer_until["sound_quiet"]:
                    self._sim_timer_until.pop("sound_quiet", None)
                    self.state["sound"] = 1
                    if not self.state["lockdown_active"]:
                        self.state["red_led"] = False
                        self.state["green_led"] = True
                self._recompute_alerts_and_comfort_locked()

        if recovered_moist:
            self._emit("garden_moisture_ok", {"moisture": 68, "ts": time.strftime("%H:%M:%S")})

    def _reader_loop(self) -> None:
        while self._running:
            self._tick_virtual_timers()
            with self._lock:
                current = self._ser
            if current and getattr(current, "is_open", False):
                try:
                    raw = current.readline()
                    if raw:
                        line = raw.decode("utf-8", errors="ignore").strip()
                        if line:
                            with self._lock:
                                self._log_serial("RX", line)
                            try:
                                parsed = json.loads(line)
                                if isinstance(parsed, dict):
                                    self._ingest_telemetry(parsed, is_hardware=True)
                            except json.JSONDecodeError:
                                pass
                except Exception as exc:
                    with self._lock:
                        self.state["error"] = str(exc)
                        self.state["connected"] = False
                        self.state["mode"] = "disconnected"
                        self._log_serial("ERR", f"Serial үзілді: {exc}")
                        try:
                            current.close()
                        except Exception:
                            pass
                        self._ser = None
                    time.sleep(1.0)
            else:
                time.sleep(0.15)

    def get_snapshot(self) -> dict[str, Any]:
        self._tick_virtual_timers()
        with self._lock:
            snap = dict(self.state)
            snap["counts"] = dict(self.state["counts"])
            snap["active_alerts"] = list(self.state["active_alerts"])
            snap["serial_logs"] = list(self._serial_logs)[-25:]
            return snap

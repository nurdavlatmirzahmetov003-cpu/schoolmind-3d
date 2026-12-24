"""Board #2 Driver: Smart Garage (Arduino Uno #2 + YOLOv8 Vehicle Detection + Face ID).

Integrates the hardware & AI activation logic from `smart-jk-project`:
- Supports BOTH pre-flashed Arduino Uno #2 protocols without reflashing:
  1. `firmata` (Default physical prototype): StandardFirmata via `pyfirmata2`, SG90 gate servo on Pin D3
     (`0°` = OPEN, `90°` = CLOSED).
  2. `serial_v2` (9600 baud `smart_post_v2.ino`): reads `S:01101001` (8 parking spots A1..A4, B1..B4),
     sends `O` (open gate), `C` (close gate), `T` (open turnstile 4s), `G0..G7` (guide spot).
- AI Camera Activation:
  - YOLOv8n (`models/yolov8n.pt`) detects `car`, `motorcycle`, `bicycle`, `bus`, `truck`, `airplane`, `boat`, `person`.
  - Dual Face ID engine: uses `face_recognition` if available + built-in OpenCV Haar+HOG cosine face matcher
    so enrolling & recognizing faces from webcam works 100% reliably on Windows Python 3.12 without C++ compilers.
  - Emits structured voice & 3D activation events so AYU (`gemini-3.8-flash-tts`: `Leda`/`Puck`) speaks warm Kazakh phrases.
"""
from __future__ import annotations

import collections
import json
import math
import pathlib
import random
import threading
import time
from typing import Any, Callable, Optional

import cv2
import numpy as np

try:
    import serial
except ImportError:  # pragma: no cover
    serial = None  # type: ignore

try:
    from pyfirmata2 import Arduino as FirmataArduino
except ImportError:  # pragma: no cover
    FirmataArduino = None  # type: ignore

try:
    import face_recognition
except ImportError:  # pragma: no cover
    face_recognition = None  # type: ignore


OPEN_ANGLE = 0
CLOSED_ANGLE = 90
SPOT_NAMES = ["A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4"]
SPOT_PRIORITY = [0, 4, 1, 5, 2, 6, 3, 7]

VEHICLE_REACTIONS: dict[str, dict[str, Any]] = {
    "car": {
        "label_kk": "Жеңіл көлік",
        "opens_gate": True,
        "phrase_key": "garage_car",
        "assign_spot": True,
    },
    "motorcycle": {
        "label_kk": "Мотоцикл",
        "opens_gate": True,
        "phrase_key": "garage_moto",
        "assign_spot": False,
    },
    "bicycle": {
        "label_kk": "Велосипед",
        "opens_gate": True,
        "phrase_key": "bicycle_ok",
        "assign_spot": False,
    },
    "bus": {
        "label_kk": "Автобус",
        "opens_gate": False,
        "phrase_key": "school_bus",
        "assign_spot": False,
    },
    "truck": {
        "label_kk": "Жүк көлігі",
        "opens_gate": False,
        "phrase_key": "garage_truck",
        "assign_spot": False,
    },
    "airplane": {
        "label_kk": "Ұшақ (әзіл тест)",
        "opens_gate": False,
        "phrase_key": "fun_airplane",
        "assign_spot": False,
    },
    "boat": {
        "label_kk": "Қайық (әзіл тест)",
        "opens_gate": False,
        "phrase_key": "fun_boat",
        "assign_spot": False,
    },
    "police": {
        "label_kk": "Полиция / Арнайы қызмет көлігі",
        "opens_gate": True,
        "phrase_key": "garage_car",
        "assign_spot": True,
    },
    "delivery": {
        "label_kk": "Асхана қызметтік фургоны",
        "opens_gate": True,
        "phrase_key": "garage_truck",
        "assign_spot": False,
    },
}

COMPLIMENT_KEYS_ANY = [
    "compliment_1",
    "compliment_2",
    "compliment_3",
    "compliment_5",
    "compliment_6",
]
COMPLIMENT_KEYS_F = ["compliment_1", "compliment_g1", "compliment_g2", "compliment_3"]
COMPLIMENT_KEYS_M = ["compliment_b1", "compliment_b2", "compliment_3", "day_wish"]


class OpenCVFaceMatcher:
    """Fast, zero-dlib face detector & HOG-embedding cosine recognizer using OpenCV."""

    def __init__(self, faces_dir: pathlib.Path) -> None:
        self.faces_dir = faces_dir
        self.faces_dir.mkdir(parents=True, exist_ok=True)
        self._cascade = None
        self._detector_lock = threading.Lock()
        self._clahe = None
        self._hog = None
        try:
            if hasattr(cv2, "CascadeClassifier") and hasattr(cv2, "data"):
                cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
                self._cascade = cv2.CascadeClassifier(cascade_path)
            if hasattr(cv2, "createCLAHE"):
                self._clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8))
            if hasattr(cv2, "HOGDescriptor"):
                self._hog = cv2.HOGDescriptor(
                    _winSize=(64, 64),
                    _blockSize=(16, 16),
                    _blockStride=(8, 8),
                    _cellSize=(8, 8),
                    _nbins=9,
                )
        except Exception:
            pass
        self._lock = threading.Lock()
        self._profiles: list[dict[str, Any]] = []

    def _extract_embedding(self, bgr_crop: np.ndarray) -> tuple[np.ndarray, Optional[np.ndarray]]:
        if bgr_crop.ndim == 3:
            # Pure NumPy grayscale + resize safe even if cv2 build is minimal
            gray = np.dot(bgr_crop[..., :3], [0.114, 0.587, 0.299]).astype(np.uint8)
        else:
            gray = bgr_crop.astype(np.uint8)

        if hasattr(cv2, "resize"):
            resized = cv2.resize(gray, (64, 64), interpolation=getattr(cv2, "INTER_AREA", 1))
        else:
            from PIL import Image
            resized = np.asarray(Image.fromarray(gray).resize((64, 64)))

        eq = self._clahe.apply(resized) if self._clahe is not None else resized
        if self._hog is not None:
            vec = self._hog.compute(eq).astype(np.float32).flatten()
        else:
            # Normalized 32x32 zero-mean unit-variance spatial gradient descriptor
            small32 = eq[::2, ::2].astype(np.float32)
            small32 = small32 - float(np.mean(small32))
            gx = np.diff(small32, axis=1, append=small32[:, -1:])
            gy = np.diff(small32, axis=0, append=small32[-1:, :])
            vec = np.concatenate([small32.flatten(), gx.flatten(), gy.flatten()]).astype(np.float32)

        norm = float(np.linalg.norm(vec))
        if norm > 1e-6:
            vec /= norm

        dlib_enc = None
        if face_recognition is not None:
            try:
                rgb = np.ascontiguousarray(bgr_crop[..., ::-1])
                h, w = rgb.shape[:2]
                encs = face_recognition.face_encodings(rgb, [(0, w, h, 0)])
                if encs:
                    dlib_enc = encs[0]
            except Exception:
                dlib_enc = None
        return vec, dlib_enc

    def detect_face_rects(self, bgr: np.ndarray) -> list[tuple[int, int, int, int]]:
        if self._cascade is None or self._cascade.empty():
            return []
        gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
        with self._detector_lock:
            rects = self._cascade.detectMultiScale(gray, scaleFactor=1.12, minNeighbors=5, minSize=(48, 48))
        return [tuple(map(int, row)) for row in rects]

    def detect_largest_face(self, bgr: np.ndarray) -> Optional[tuple[int, int, int, int]]:
        return max(self.detect_face_rects(bgr), key=lambda r: r[2] * r[3], default=None)

    def reload_profiles(self, rows: list[dict[str, Any]]) -> int:
        loaded: list[dict[str, Any]] = []
        for row in rows:
            img_path = pathlib.Path(row["photo_path"])
            if not img_path.is_absolute():
                img_path = self.faces_dir / img_path.name
            if not img_path.exists():
                continue
            raw = np.fromfile(str(img_path), dtype=np.uint8)
            img = cv2.imdecode(raw, cv2.IMREAD_COLOR)
            if img is None:
                continue
            rect = self.detect_largest_face(img)
            if rect:
                x, y, w, h = rect
                crop = img[y : y + h, x : x + w]
            else:
                crop = img
            if crop.size == 0:
                continue
            hog_vec, dlib_enc = self._extract_embedding(crop)
            loaded.append(
                {
                    "id": row["id"],
                    "key": row["person_key"],
                    "name": row["name_kk"],
                    "gender": row.get("gender") or "m",
                    "role": row.get("role_kk") or "Тұрғын / Оқушы",
                    "hog": hog_vec,
                    "dlib": dlib_enc,
                }
            )
        with self._lock:
            self._profiles = loaded
        return len(loaded)

    def enroll_from_bgr(self, bgr: np.ndarray, filename_stem: str) -> tuple[bool, str, Optional[pathlib.Path]]:
        rect = self.detect_largest_face(bgr)
        if rect is None:
            return False, "Кадрдан адамның бет-әлпеті анық көрінбеді. Камераға тіке қарап қайта түсіріңіз.", None
        x, y, w, h = rect
        pad_x, pad_y = int(w * 0.18), int(h * 0.18)
        x0, y0 = max(0, x - pad_x), max(0, y - pad_y)
        x1, y1 = min(bgr.shape[1], x + w + pad_x), min(bgr.shape[0], y + h + pad_y)
        crop = bgr[y0:y1, x0:x1]
        out_path = self.faces_dir / f"{filename_stem}.jpg"
        if hasattr(cv2, "imencode"):
            ok, buf = cv2.imencode(".jpg", crop, [int(getattr(cv2, "IMWRITE_JPEG_QUALITY", 1)), 92])
            if not ok:
                return False, "Суретті сақтау мүмкін болмады", None
            out_path.write_bytes(buf.tobytes())
        else:
            from PIL import Image
            Image.fromarray(crop[..., ::-1]).save(str(out_path), format="JPEG", quality=92)
        return True, "Бет үлгісі сәтті сақталды", out_path

    def recognize_faces(self, bgr: np.ndarray) -> list[dict[str, Any]]:
        scale = min(1.0, 640.0 / max(1, bgr.shape[1]))
        small = cv2.resize(bgr, (0, 0), fx=scale, fy=scale) if scale < 1.0 else bgr
        rects = self.detect_face_rects(small)
        results: list[dict[str, Any]] = []
        with self._lock:
            profiles = list(self._profiles)

        for (sx, sy, sw, sh) in rects[:4]:
            x, y, w, h = (
                int(sx / scale),
                int(sy / scale),
                int(sw / scale),
                int(sh / scale),
            )
            crop = bgr[max(0, y) : min(bgr.shape[0], y + h), max(0, x) : min(bgr.shape[1], x + w)]
            if crop.size == 0:
                continue
            hog_vec, dlib_enc = self._extract_embedding(crop)

            best_match: Optional[dict[str, Any]] = None
            best_score = 0.0

            for prof in profiles:
                if dlib_enc is not None and prof["dlib"] is not None and face_recognition is not None:
                    dist = float(face_recognition.face_distance([prof["dlib"]], dlib_enc)[0])
                    if dist <= 0.50:
                        score = max(0.0, 1.0 - dist)
                        if score > best_score:
                            best_score = score
                            best_match = prof
                else:
                    sim = float(np.dot(hog_vec, prof["hog"]))
                    if sim >= 0.76 and sim > best_score:
                        best_score = sim
                        best_match = prof

            if best_match:
                results.append(
                    {
                        "registered": True,
                        "key": best_match["key"],
                        "name": best_match["name"],
                        "gender": best_match["gender"],
                        "role": best_match["role"],
                        "confidence": round(min(0.99, best_score), 2),
                        "box": [x, y, x + w, y + h],
                    }
                )
            else:
                results.append(
                    {
                        "registered": False,
                        "key": "unknown_face",
                        "name": "Тіркелмеген адам",
                        "gender": "any",
                        "role": "Бөгде",
                        "confidence": 0.0,
                        "box": [x, y, x + w, y + h],
                    }
                )
        return results


class SmartGarageController:
    """Thread-safe manager for Arduino Uno #2 (Smart Garage) + YOLOv8 + Face ID."""

    def __init__(
        self,
        project_root: pathlib.Path,
        faces_dir: pathlib.Path,
        on_event: Optional[Callable[[str, dict[str, Any]], None]] = None,
    ) -> None:
        self._lock = threading.Lock()
        self._project_root = project_root
        self._on_event = on_event
        self.face_matcher = OpenCVFaceMatcher(faces_dir)

        phrases_file = project_root / "backend" / "data" / "phrases.json"
        self.phrases: dict[str, dict[str, str]] = (
            json.loads(phrases_file.read_text(encoding="utf-8")) if phrases_file.exists() else {}
        )

        self._firmata_board: Any = None
        self._firmata_servo: Any = None
        self._serial_conn: Any = None
        self._yolo_model: Any = None
        self._yolo_lock = threading.Lock()
        self._yolo_error: Optional[str] = None

        self._gate_open_until = 0.0
        self._turnstile_open_until = 0.0
        self._last_announced: dict[str, float] = {}
        self._streak: dict[str, int] = collections.defaultdict(int)
        self._serial_logs: collections.deque[dict[str, str]] = collections.deque(maxlen=80)
        self._running = True

        self.state: dict[str, Any] = {
            "connected": False,
            "mode": "disconnected",  # "firmata" | "serial_v2" | "virtual" | "disconnected"
            "protocol": "firmata",   # selected protocol for connect
            "port": None,
            "gate_open": False,
            "servo_angle": CLOSED_ANGLE,  # 0° = OPEN, 90° = CLOSED
            "turnstile_open": False,
            "spots_occupied": [False] * 8,
            "free_spots": 8,
            "guided_spot": None,
            "last_detection": None,
            "last_detection_type": None,  # "car" | "motorcycle" | "face" | ...
            "last_person": None,
            "last_phrase": None,
            "detections": [],
            "yolo_ready": False,
            "registered_faces_count": 0,
            "last_seen": None,
            "error": None,
            "event_seq": 0,
            "last_event": None,
        }

        threading.Thread(target=self._watchdog_loop, daemon=True, name="SmartGarageWatchdog").start()

    def _log(self, direction: str, text: str) -> None:
        self._serial_logs.append(
            {"ts": time.strftime("%H:%M:%S"), "dir": direction, "text": text[:260]}
        )

    def _emit(self, event_type: str, payload: dict[str, Any]) -> None:
        if self._on_event:
            threading.Thread(target=self._on_event, args=(event_type, payload), daemon=True).start()

    def sync_faces(self, face_rows: list[dict[str, Any]]) -> int:
        cnt = self.face_matcher.reload_profiles(face_rows)
        with self._lock:
            self.state["registered_faces_count"] = cnt
        return cnt

    def _ensure_yolo(self) -> Any:
        if self._yolo_model is not None:
            return self._yolo_model
        with self._yolo_lock:
            if self._yolo_model is not None:
                return self._yolo_model
            try:
                from ultralytics import YOLO

                weights = self._project_root / "models" / "yolov8n.pt"
                self._yolo_model = YOLO(str(weights if weights.exists() else "yolov8n.pt"))
                with self._lock:
                    self.state["yolo_ready"] = True
                    self._yolo_error = None
            except Exception as exc:
                self._yolo_error = str(exc)
                with self._lock:
                    self.state["yolo_ready"] = False
            return self._yolo_model

    def connect(self, port: str, protocol: str = "firmata") -> tuple[bool, str]:
        port = (port or "").strip()
        protocol = (protocol or "firmata").strip().lower()
        if not port:
            return False, "Ақылды гараж үшін COM порт таңдалмады"

        self.disconnect()

        if protocol == "firmata":
            if FirmataArduino is None:
                return False, "pyfirmata2 орнатылмаған (py -m pip install pyfirmata2)"
            # Quick 2.2s guard: make sure the user didn't pick Uno #1's 9600-baud JSON port by mistake
            if serial is not None:
                try:
                    with serial.Serial(port, 9600, timeout=0.35) as test_s:
                        t_end = time.time() + 2.2
                        while time.time() < t_end:
                            ln = test_s.readline().decode("utf-8", errors="ignore")
                            if '"distance"' in ln or '"moisture"' in ln:
                                return (
                                    False,
                                    f"{port} портында Uno #1 (Мектеп · JSON 9600) жалғанып тұр! «⚡ Екі платаны Авто-Қосу» батырмасын басыңыз.",
                                )
                except Exception as exc:
                    return False, f"{port} порты бос емес немесе қолжетімсіз: {exc}"
            try:
                board = FirmataArduino(port)
                servo = board.get_pin("d:3:s")
                servo.write(CLOSED_ANGLE)
                with self._lock:
                    self._firmata_board = board
                    self._firmata_servo = servo
                    self.state.update(
                        {
                            "connected": True,
                            "mode": "firmata",
                            "protocol": "firmata",
                            "port": port,
                            "gate_open": False,
                            "servo_angle": CLOSED_ANGLE,
                            "error": None,
                            "last_seen": time.strftime("%H:%M:%S"),
                        }
                    )
                    self._log("SYS", f"Arduino Uno #2 (StandardFirmata D3) қосылды: {port}")
                self._emit("garage_connected", {"port": port, "protocol": "firmata"})
                return True, f"{port} (StandardFirmata · Pin D3 Серво)"
            except Exception as exc:
                err = str(exc)
                with self._lock:
                    self.state.update({"connected": False, "mode": "disconnected", "error": err})
                    self._log("ERR", f"Firmata қосылу қатесі ({port}): {err}")
                return False, err

        # Serial v2.0 (9600 baud — smart_post_v2.ino)
        if serial is None:
            return False, "pyserial орнатылмаған"
        try:
            conn = serial.Serial(port, 9600, timeout=0.5)
            time.sleep(2.0)
            with self._lock:
                self._serial_conn = conn
                self.state.update(
                    {
                        "connected": True,
                        "mode": "serial_v2",
                        "protocol": "serial_v2",
                        "port": port,
                        "gate_open": False,
                        "servo_angle": CLOSED_ANGLE,
                        "error": None,
                        "last_seen": time.strftime("%H:%M:%S"),
                    }
                )
                self._log("SYS", f"Arduino Uno #2 (Serial v2.0 @ 9600) қосылды: {port}")
            self._emit("garage_connected", {"port": port, "protocol": "serial_v2"})
            return True, f"{port} (Serial v2.0 · 9600 baud)"
        except Exception as exc:
            err = str(exc)
            with self._lock:
                self.state.update({"connected": False, "mode": "disconnected", "error": err})
                self._log("ERR", f"Serial v2 қосылу қатесі ({port}): {err}")
            return False, err

    def disconnect(self) -> None:
        with self._lock:
            if self._firmata_servo is not None:
                try:
                    self._firmata_servo.write(CLOSED_ANGLE)
                except Exception:
                    pass
            if self._firmata_board is not None:
                try:
                    self._firmata_board.exit()
                except Exception:
                    pass
            if self._serial_conn is not None and getattr(self._serial_conn, "is_open", False):
                try:
                    self._serial_conn.write(b"C\n")
                    self._serial_conn.close()
                except Exception:
                    pass
            self._firmata_board = None
            self._firmata_servo = None
            self._serial_conn = None
            self.state.update(
                {
                    "connected": False,
                    "mode": "disconnected",
                    "port": None,
                    "gate_open": False,
                    "servo_angle": CLOSED_ANGLE,
                }
            )
            self._log("SYS", "Arduino Uno #2 (Ақылды гараж) ажыратылды")

    def _write_hardware_gate(self, open_gate: bool, guide_spot_idx: Optional[int] = None) -> None:
        angle = OPEN_ANGLE if open_gate else CLOSED_ANGLE
        with self._lock:
            f_servo = self._firmata_servo
            s_conn = self._serial_conn
            if not self.state["connected"] and self.state["mode"] == "disconnected":
                self.state["mode"] = "virtual"
            self.state["gate_open"] = open_gate
            self.state["servo_angle"] = angle
            self.state["last_seen"] = time.strftime("%H:%M:%S")
            if guide_spot_idx is not None and 0 <= guide_spot_idx < 8:
                self.state["guided_spot"] = SPOT_NAMES[guide_spot_idx]

        if f_servo is not None:
            try:
                f_servo.write(angle)
                with self._lock:
                    self.state["error"] = None
                    self._log("TX-D3", f"Servo D3 -> {angle}° ({'АШЫҚ' if open_gate else 'ЖАБЫҚ'})")
            except Exception as exc:
                with self._lock:
                    self.state["error"] = str(exc)
        elif s_conn is not None and getattr(s_conn, "is_open", False):
            try:
                if open_gate and guide_spot_idx is not None:
                    s_conn.write(f"G{guide_spot_idx}\n".encode("utf-8"))
                cmd = "O" if open_gate else "C"
                s_conn.write(f"{cmd}\n".encode("utf-8"))
                with self._lock:
                    self.state["error"] = None
                    self._log("TX", f"{cmd} ({'АШЫҚ' if open_gate else 'ЖАБЫҚ'})")
            except Exception as exc:
                with self._lock:
                    self.state["error"] = str(exc)
        else:
            with self._lock:
                self._log("SIM-D3", f"Виртуалды Гараж Серво D3 -> {angle}° ({'АШЫҚ' if open_gate else 'ЖАБЫҚ'})")

    def set_gate(self, open_gate: bool, hold_seconds: float = 6.0, reason: str = "Қолмен басқару") -> dict[str, Any]:
        now = time.time()
        spot_idx = self._pick_free_spot() if open_gate else None
        if open_gate:
            self._gate_open_until = now + max(2.0, float(hold_seconds))
        else:
            self._gate_open_until = 0.0
        self._write_hardware_gate(open_gate, guide_spot_idx=spot_idx)

        with self._lock:
            self.state["event_seq"] += 1
            ev = {
                "type": "garage_gate",
                "open": open_gate,
                "angle": OPEN_ANGLE if open_gate else CLOSED_ANGLE,
                "reason": reason,
                "spot": SPOT_NAMES[spot_idx] if spot_idx is not None else None,
                "ts": time.strftime("%H:%M:%S"),
            }
            self.state["last_event"] = ev
        self._emit("garage_gate", ev)
        return self.get_snapshot()

    def open_turnstile(self, reason: str = "Face ID") -> None:
        now = time.time()
        with self._lock:
            self._turnstile_open_until = now + 4.0
            self.state["turnstile_open"] = True
            s_conn = self._serial_conn
        if s_conn is not None and getattr(s_conn, "is_open", False):
            try:
                s_conn.write(b"T\n")
                with self._lock:
                    self._log("TX", "T (Жаяу турникет 4 сек ашылды)")
            except Exception:
                pass

    def _pick_free_spot(self) -> Optional[int]:
        with self._lock:
            occ = list(self.state["spots_occupied"])
        for idx in SPOT_PRIORITY:
            if not occ[idx]:
                return idx
        return None

    def _compose_phrase(self, keys: list[str], fallback: str = "") -> str:
        parts = []
        for k in keys:
            item = self.phrases.get(k)
            if item and item.get("text"):
                parts.append(item["text"].strip())
        return " ".join(parts).strip() or fallback

    def trigger_activation(
        self,
        category: str,
        person_name: Optional[str] = None,
        gender: str = "any",
        confidence: float = 0.92,
        cooldown_sec: float = 6.5,
    ) -> Optional[dict[str, Any]]:
        """Execute Smart Garage hardware servo activation + Kazakh greeting composition."""
        now = time.time()
        dedup_key = f"{category}:{person_name or ''}"

        if category == "face_ok" and person_name:
            opens = True
            comp_pool = COMPLIMENT_KEYS_F if gender == "f" else COMPLIMENT_KEYS_M
            comp_text = self._compose_phrase([random.choice(comp_pool)])
            spoken_text = f"Қош келдіңіз, {person_name}! Гараж қақпасы ашылды. {comp_text}"
            label_kk = f"Face ID: {person_name}"
            spot_idx = None
        elif category == "face_unknown":
            opens = False
            spoken_text = self._compose_phrase(["ped_stranger", "stranger_kind"], "Кешіріңіз, сіз тіркелмегенсіз.")
            label_kk = "Face ID: Тіркелмеген адам"
            spot_idx = None
        elif category in VEHICLE_REACTIONS:
            meta = VEHICLE_REACTIONS[category]
            opens = bool(meta["opens_gate"])
            label_kk = meta["label_kk"]
            spot_idx = self._pick_free_spot() if (opens and meta["assign_spot"]) else None
            keys = [meta["phrase_key"]]
            if spot_idx is not None:
                keys.append(f"spot_{SPOT_NAMES[spot_idx]}")
            elif opens and meta["assign_spot"] and spot_idx is None:
                opens = False
                keys = ["no_spot"]
            spoken_text = self._compose_phrase(keys, f"{label_kk} анықталды.")
        else:
            return None

        if opens:
            self._gate_open_until = now + 6.5
            self._write_hardware_gate(True, guide_spot_idx=spot_idx)
            if category == "face_ok":
                self.open_turnstile(reason=label_kk)

        should_announce = (now - self._last_announced.get(dedup_key, 0.0)) >= cooldown_sec
        if should_announce:
            self._last_announced[dedup_key] = now

        ev = {
            "type": "garage_activation",
            "category": category,
            "label": label_kk,
            "person": person_name,
            "confidence": round(float(confidence), 2),
            "gate_opened": opens,
            "spot": SPOT_NAMES[spot_idx] if spot_idx is not None else None,
            "speak_text": spoken_text if should_announce else None,
            "phrase_text": spoken_text,
            "ts": time.strftime("%H:%M:%S"),
        }
        with self._lock:
            self.state["last_detection"] = label_kk
            self.state["last_detection_type"] = category
            if person_name:
                self.state["last_person"] = person_name
            self.state["last_phrase"] = spoken_text
            self.state["event_seq"] += 1
            self.state["last_event"] = ev
            self._log("AI", f"{label_kk} ({int(confidence * 100)}%) -> {'АШЫҚ 0°' if opens else 'ЖАБЫҚ 90°'}")

        if should_announce:
            self._emit("garage_activation", ev)
        return ev

    def analyze_frame_bytes(
        self,
        image_bytes: bytes,
        enable_yolo: bool = True,
        enable_face: bool = True,
        allow_actuation: bool = True,
        person_only: bool = False,
    ) -> dict[str, Any]:
        """Run YOLOv8 vehicle detection + Face ID on a webcam JPEG frame and drive Uno #2."""
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if frame is None:
            return {"ok": False, "error": "Кадр оқылмады"}

        h, w = frame.shape[:2]
        detections: list[dict[str, Any]] = []
        seen_keys: set[str] = set()
        activated_event: Optional[dict[str, Any]] = None

        # 1) YOLOv8 Vehicle & Person Detection
        person_count = 0
        if enable_yolo:
            model = self._ensure_yolo()
            if model is not None:
                results = model(frame, verbose=False, conf=0.40 if person_only else 0.48,
                                classes=[0] if person_only else None)
                names = model.names
                for res in results:
                    for b in res.boxes:
                        cls_name = names[int(b.cls[0])]
                        conf = float(b.conf[0])
                        x1, y1, x2, y2 = [int(v) for v in b.xyxy[0]]
                        if cls_name == "person":
                            person_count += 1
                            detections.append(
                                {
                                    "kind": "person",
                                    "label": f"Адам {int(conf * 100)}%",
                                    "conf": round(conf, 2),
                                    "color": "#38bdf8",
                                    "box": [x1, y1, x2, y2],
                                }
                            )
                        elif cls_name in VEHICLE_REACTIONS:
                            meta = VEHICLE_REACTIONS[cls_name]
                            seen_keys.add(cls_name)
                            detections.append(
                                {
                                    "kind": cls_name,
                                    "label": f"{meta['label_kk']} {int(conf * 100)}%",
                                    "conf": round(conf, 2),
                                    "color": "#22c55e" if meta["opens_gate"] else "#ef4444",
                                    "box": [x1, y1, x2, y2],
                                }
                            )

        if person_only:
            # Use face rectangles for the display, without looking up anyone's identity.
            bodies = list(detections)
            for x, y, fw, fh in self.face_matcher.detect_face_rects(frame):
                cx, cy = x + fw / 2, y + fh / 2
                face_box = [x, y, x + fw, y + fh]
                candidates = [
                    body for body in bodies if "face_box" not in body
                    and body["box"][0] <= cx <= body["box"][2]
                    and body["box"][1] <= cy <= body["box"][1] + (body["box"][3] - body["box"][1]) * .65
                ]
                if candidates:
                    body = min(candidates, key=lambda item: abs((item["box"][0] + item["box"][2]) / 2 - cx))
                    body["face_box"] = face_box
                elif not any("face_box" in body and
                             abs((body["face_box"][0] + body["face_box"][2]) / 2 - cx) < fw / 2 and
                             abs((body["face_box"][1] + body["face_box"][3]) / 2 - cy) < fh / 2
                             for body in detections):
                    detections.append({
                        "kind": "person", "label": "Адам", "color": "#38bdf8",
                        "box": face_box, "face_box": face_box,
                    })
                    person_count += 1

        # 2) Face ID Recognition
        if enable_face:
            faces = self.face_matcher.recognize_faces(frame)
            for f in faces:
                fkey = f"face:{f['name']}" if f["registered"] else "face_unknown"
                seen_keys.add(fkey)
                detections.append(
                    {
                        "kind": "face_ok" if f["registered"] else "face_unknown",
                        "label": (
                            f"{f['name']} ({int(f['confidence'] * 100)}%)"
                            if f["registered"]
                            else "Тіркелмеген бет"
                        ),
                        "person": f["name"] if f["registered"] else None,
                        "gender": f["gender"],
                        "conf": f["confidence"] or 0.85,
                        "color": "#22c55e" if f["registered"] else "#f97316",
                        "box": f["box"],
                    }
                )

        # 3) Multi-frame streak confirmation (prevents single-frame false positives)
        if allow_actuation:
            for k in list(self._streak.keys()):
                if k not in seen_keys:
                    self._streak[k] = max(0, self._streak[k] - 1)

        for d in detections:
            kind = d["kind"]
            if kind == "person" or not allow_actuation:
                continue
            skey = f"face:{d.get('person')}" if kind == "face_ok" else kind
            self._streak[skey] += 1
            need = 2 if kind != "face_unknown" else 3
            if self._streak[skey] >= need:
                if kind == "face_ok":
                    ev = self.trigger_activation(
                        "face_ok",
                        person_name=d.get("person"),
                        gender=d.get("gender", "any"),
                        confidence=d["conf"],
                    )
                elif kind == "face_unknown":
                    ev = self.trigger_activation("face_unknown", confidence=0.8)
                else:
                    ev = self.trigger_activation(kind, confidence=d["conf"])
                if ev and activated_event is None:
                    activated_event = ev

        with self._lock:
            self.state["detections"] = detections
            self.state["last_seen"] = time.strftime("%H:%M:%S")

        return {
            "ok": True,
            "width": w,
            "height": h,
            "person_count": person_count,
            "detections": detections,
            "activated": activated_event,
            "gate_open": self.state["gate_open"],
            "servo_angle": self.state["servo_angle"],
        }

    def toggle_spot_virtual(self, spot_index: int) -> dict[str, Any]:
        if 0 <= spot_index < 8:
            with self._lock:
                occ = list(self.state["spots_occupied"])
                occ[spot_index] = not occ[spot_index]
                self.state["spots_occupied"] = occ
                self.state["free_spots"] = occ.count(False)
        return self.get_snapshot()

    def _watchdog_loop(self) -> None:
        while self._running:
            now = time.time()
            should_close_gate = False
            with self._lock:
                if self.state["gate_open"] and self._gate_open_until > 0 and now >= self._gate_open_until:
                    self._gate_open_until = 0.0
                    should_close_gate = True
                if self.state["turnstile_open"] and self._turnstile_open_until > 0 and now >= self._turnstile_open_until:
                    self._turnstile_open_until = 0.0
                    self.state["turnstile_open"] = False
                s_conn = self._serial_conn

            if should_close_gate:
                self._write_hardware_gate(False)
                self._emit(
                    "garage_gate",
                    {
                        "type": "garage_gate",
                        "open": False,
                        "angle": CLOSED_ANGLE,
                        "reason": "Авто-жабылу (нысан өтті)",
                        "ts": time.strftime("%H:%M:%S"),
                    },
                )

            # Read Serial v2 parking occupancy if connected in serial_v2 mode
            if s_conn is not None and getattr(s_conn, "is_open", False):
                try:
                    if s_conn.in_waiting:
                        line = s_conn.readline().decode("utf-8", errors="ignore").strip()
                        if line:
                            with self._lock:
                                self._log("RX", line)
                            if line.startswith("S:") and len(line) >= 10:
                                occ = [ch == "1" for ch in line[2:10]]
                                with self._lock:
                                    self.state["spots_occupied"] = occ
                                    self.state["free_spots"] = occ.count(False)
                                    self.state["last_seen"] = time.strftime("%H:%M:%S")
                except Exception as exc:
                    with self._lock:
                        self.state["error"] = str(exc)
                        self.state["connected"] = False
                        self.state["mode"] = "disconnected"
                        try:
                            s_conn.close()
                        except Exception:
                            pass
                        self._serial_conn = None

            time.sleep(0.15)

    def get_snapshot(self) -> dict[str, Any]:
        with self._lock:
            snap = dict(self.state)
            snap["spots"] = [
                {
                    "name": SPOT_NAMES[i],
                    "occupied": bool(self.state["spots_occupied"][i]),
                    "guided": self.state.get("guided_spot") == SPOT_NAMES[i],
                }
                for i in range(8)
            ]
            snap["serial_logs"] = list(self._serial_logs)[-25:]
            if self._yolo_error:
                snap["yolo_error"] = self._yolo_error
            return snap

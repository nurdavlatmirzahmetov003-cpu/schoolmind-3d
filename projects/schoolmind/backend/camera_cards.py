
"""Camera cards for the tabletop RFID demonstration."""
import base64
import hmac
from pathlib import Path
import secrets
import threading
import time

import cv2
import numpy as np
import qrcode


ROLES = {
    "student": ("Оқушы", "44 12 4E 7B"),
    "teacher": ("Мұғалім", "24 C5 4D 7B"),
    "parent": ("Ата-ана", "5B 40 AC 55"),
}


class CameraCards:
    def __init__(self, key_path: Path):
        self._key_path = key_path
        self._key = None
        self._lock = threading.Lock()
        self._scene = ""
        self._last_role = None
        self._last_seen = 0.0

    def _token(self, role):
        with self._lock:
            if self._key is None:
                try:
                    with self._key_path.open("xb") as new_key:
                        new_key.write(secrets.token_bytes(32))
                except FileExistsError:
                    pass
                self._key = self._key_path.read_bytes()
        signature = base64.urlsafe_b64encode(hmac.digest(self._key, role.encode(), "sha256")[:12])
        return "SM-CARD:" + role + ":" + signature.decode()

    def marker(self, role):
        return qrcode.make(self._token(role), box_size=9, border=4)

    def match(self, jpeg, scene):
        frame = cv2.imdecode(np.frombuffer(jpeg, dtype=np.uint8), cv2.IMREAD_COLOR)
        if frame is None:
            raise ValueError("Камера кадры оқылмады.")
        token, points, _ = cv2.QRCodeDetector().detectAndDecode(frame)
        role = None
        candidate = token.split(":")[1] if token.startswith("SM-CARD:") else ""
        if candidate in ROLES and token.isascii() and hmac.compare_digest(token, self._token(candidate)):
            role = candidate
        box = None
        if role is not None and points is not None:
            flat = points.reshape(-1, 2)
            box = [int(flat[:, 0].min()), int(flat[:, 1].min()), int(flat[:, 0].max()), int(flat[:, 1].max())]
        now = time.monotonic()
        with self._lock:
            if scene != self._scene:
                self._scene = scene
                self._last_role = None
            if role is None:
                if now - self._last_seen > .8:
                    self._last_role = None
                return None, box, False
            changed = role != self._last_role
            self._last_role = role
            self._last_seen = now
            return role, box, changed

    def retry(self, role):
        with self._lock:
            if self._last_role == role:
                self._last_role = None


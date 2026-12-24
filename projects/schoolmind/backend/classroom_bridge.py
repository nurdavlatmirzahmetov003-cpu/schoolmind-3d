"""Mirror the current local lesson and confirmed Sites check-ins over HTTPS."""

import base64
import hashlib
import json
import secrets
import threading
import time
import urllib.request
from pathlib import Path


STUDENT_LOGINS = (
    "alikhan.bolatuly", "ayaulym.serikkyzy", "erasyl.kairatuly", "kausar.nurlankyzy",
    "sanzhar.talgatuly", "inkar.daurenkyzy", "nursultan.adiluly", "madina.askarkyzy",
    "dias.maratuly", "aruzhan.bakytkyzy",
)
PARENT_LOGINS = (
    "bolat.ermekuly", "serik.tolegenuly", "kairat.nurzhanuly", "asel.muratkyzy",
    "talgat.orazuly", "dauren.sabituly", "adil.bekzatuly", "gulzhan.askarkyzy",
    "marat.esenuly", "bakytzhan.kanatuly",
)
STAFF_ACCOUNTS = (
    ("gulnar.seitkyzy", "Гүлнар Сейітқызы", "teacher"),
    ("nurdaulet.myrzakhmetov", "Нұрдәулет Мырзахметов", "admin"),
)


class ClassroomBridge:
    def __init__(self, db, origin, key, instance_dir: Path, on_checkin):
        self.db = db
        self.origin = origin.rstrip("/")
        self.key = key
        self.credentials_path = instance_dir / "phone_credentials.json"
        self.on_checkin = on_checkin
        self.enabled = self.origin.startswith("https://") and bool(key)
        self.ready_token = None
        self.last_error = None
        self._accounts = None
        self._present = None
        self._acks = []
        self._lock = threading.Lock()
        self._started = False

    def start(self):
        if self.enabled and not self._started:
            self._started = True
            threading.Thread(target=self._loop, name="classroom-sites", daemon=True).start()

    def status(self, lesson_token):
        return {
            "configured": self.enabled, "origin": self.origin if self.enabled else None,
            "ready": lesson_token == self.ready_token, "error": self.last_error,
        }

    def prepare_named_accounts(self):
        saved = json.loads(self.credentials_path.read_text(encoding="utf-8")) if self.credentials_path.exists() else {}
        if saved.get("version") != 2:
            saved = {"version": 2, "students": [], "roles": []}
            for student in self.db.get_classroom_state()["students"]:
                number = student["student_no"]
                if not 1 <= number <= len(STUDENT_LOGINS):
                    continue
                saved["students"].append(self._new_credentials(
                    STUDENT_LOGINS[number - 1], student["full_name"], "student", number
                ))
                saved["roles"].append(self._new_credentials(
                    PARENT_LOGINS[number - 1], student["parent_name"], "parent", number
                ))
            saved["roles"].extend(
                self._new_credentials(username, name, role, None)
                for username, name, role in STAFF_ACCOUNTS
            )
            self.credentials_path.parent.mkdir(exist_ok=True, parents=True)
            temp = self.credentials_path.with_suffix(".tmp")
            temp.write_text(json.dumps(saved, ensure_ascii=False, indent=2), encoding="utf-8")
            temp.replace(self.credentials_path)
        self.db.install_named_classroom_accounts(saved["students"] + saved["roles"])
        return saved

    def _credentials(self, students):
        profiles = [
            {key: student[key] for key in ("student_no", "full_name", "parent_name")}
            for student in students
        ]
        saved = json.loads(self.credentials_path.read_text(encoding="utf-8"))
        snapshot = (saved, profiles)
        if snapshot == self._accounts:
            return None
        accounts = [
            {"student_no": row["student_no"], **self._public_credentials(row)}
            for row in saved["students"]
        ]
        role_accounts = [
            {"role": row["role"], "student_no": row["student_no"], **self._public_credentials(row)}
            for row in saved["roles"]
        ]
        return snapshot, {"accounts": accounts, "role_accounts": role_accounts, "profiles": profiles}

    @staticmethod
    def _new_credentials(username, full_name, role, student_no):
        prefix = username.split(".", 1)[0].capitalize()
        return {
            "username": username, "full_name": full_name, "role": role, "student_no": student_no,
            "password": f"{prefix}-{secrets.token_urlsafe(9)}",
            "salt": base64.b64encode(secrets.token_bytes(16)).decode("ascii"),
        }

    @staticmethod
    def _public_credentials(row):
        digest = hashlib.pbkdf2_hmac("sha256", row["password"].encode(), base64.b64decode(row["salt"]), 100_000)
        return {"username": row["username"], "salt": row["salt"], "digest": digest.hex()}

    def sync_once(self):
        with self._lock:
            state = self.db.get_classroom_state()
            lesson = state["session"]
            token = lesson["qr_token"]
            present = [student["student_no"] for student in state["students"] if student["present"]]
            attendance = (lesson["id"], present)
            payload = {"lesson": {"id": lesson["id"], "token": token,
                                   "subject": lesson["subject_kk"], "room": lesson["room_kk"]},
                       "acks": self._acks}
            if self._present != attendance:
                payload["present"] = present
            accounts = self._credentials(state["students"])
            if accounts:
                payload.update(accounts[1])
            req = urllib.request.Request(
                self.origin + "/api/bridge", data=json.dumps(payload).encode(),
                headers={"Authorization": "Bearer " + self.key, "Content-Type": "application/json",
                         "User-Agent": "SchoolMind-Attendance/1.0", "Accept": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=6) as res:
                response = json.load(res)
            if not response.get("ok"):
                raise RuntimeError("Sites сабақ дерегін қабылдамады.")
            if accounts and not response.get("profiles_saved"):
                raise RuntimeError("Sites рөлдерді әлі қабылдамады.")
            if accounts:
                self._accounts = accounts[0]
            self._present = attendance
            self.ready_token = token if response.get("ready") else None
            self.last_error = None if self.ready_token else "Сабақ QR-ы жаңартылып жатыр."
            self._acks = []
            for item in response["pending"]:
                ok, _, event = self.db.checkin_student_qr(item["student_no"], "", synced_lesson_id=item["lesson_id"])
                if ok:
                    self._acks.append(item)
                    if event:
                        self.on_checkin(event)
            if not self.ready_token and self.db.get_classroom_state()["session"]["qr_token"] == token:
                self.db.start_or_update_lesson(lesson["subject_kk"], lesson["room_kk"], lesson["teacher_name"])

    def _loop(self):
        while True:
            try:
                self.sync_once()
            except (OSError, ValueError, RuntimeError) as err:
                self.ready_token = None
                self.last_error = f"Sites байланысы күтілуде ({type(err).__name__})."
            time.sleep(3)

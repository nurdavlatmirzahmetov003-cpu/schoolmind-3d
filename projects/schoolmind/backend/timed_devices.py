
"""Run short, typed timing rules on the SchoolMind mock-up."""
from dataclasses import dataclass
import math
import re
import threading
import time
import unicodedata

DEVICES = {
    "lamp": ("Ақ шам", "white_led", "WHITE_LED_ON", "WHITE_LED_OFF"),
    "lcd": ("LCD дисплей", "lcd_on", "DISPLAY_ON", "DISPLAY_OFF"),
}

_NUMBERS = {
    "бір": 1, "екі": 2, "үш": 3, "төрт": 4, "бес": 5, "алты": 6, "жеті": 7,
    "сегіз": 8, "тоғыз": 9, "он": 10, "жиырма": 20, "отыз": 30, "қырық": 40,
    "елу": 50, "алпыс": 60, "жетпіс": 70, "сексен": 80, "тоқсан": 90, "жүз": 100,
}
_WORD_NUMBER = "(?:" + "|".join(_NUMBERS) + ")"
_NUMBER = r"(?:[0-9]{1,3}|" + _WORD_NUMBER + r"(?:\s+" + _WORD_NUMBER + r"){0,2})"
_INTERVAL = re.compile(r"\b(?:(?P<each>әр)\s+)?(?P<number>" + _NUMBER
                       + r")\s+секунд(?:та|тан)?(?:\s+(?P<every>сайын))?\b")
_DURATION = re.compile(r"\b(?P<number>" + _NUMBER
                       + r")\s+(?P<unit>секунд|минут)\s+(?:бойы|ішінде)\b")


@dataclass(frozen=True)
class TimedRule:
    device: str
    interval: int
    duration: int

    def as_dict(self):
        return dict(device=self.device, interval=self.interval, duration=self.duration)


def parse_timed_rule(transcript):
    phrase = unicodedata.normalize("NFKC", transcript).lower().strip()
    if len(phrase) > 240 or "?" in phrase or re.search(
        r"\b(?:егер|немесе|сосын|содан|кейін|ертең|айтсам|деп\s+айт\w*|болмаса|емес|"
        r"қоспа\w*|өшірме\w*|сөндірме\w*|жанбасын|өшпесін|ма|ме|ба|бе|па|пе)\b", phrase
    ):
        return None
    targets = set()
    if re.search(r"\b(?:шам\w*|жарық\w*)\b", phrase):
        targets.add("lamp")
    if re.search(r"\b(?:дисплей\w*|экран\w*|lcd|лсд)\b", phrase):
        targets.add("lcd")
    if len(targets) != 1 or re.search(r"\b(?:гараж\w*|серво\w*|пост\w*|қақпа\w*|шлагбаум\w*|камера\w*|сорғы\w*|қызыл|жасыл)\b", phrase):
        return None
    if not re.search(r"\b(?:жан(?:ып|сын|ады)?|жағып|қос(?:ып|ылып|ылсын|ылуы)?)\b", phrase) or not re.search(
        r"\b(?:өш(?:іп|сін|еді)?|өшір(?:ілсін|іп)?|сөн(?:іп|сін|еді)?)\b", phrase
    ):
        return None
    interval_matches = [match for match in _INTERVAL.finditer(phrase) if match["each"] or match["every"]]
    duration_matches = list(_DURATION.finditer(phrase))
    if len(interval_matches) != 1 or len(duration_matches) > 1:
        return None

    def seconds(match):
        words = match["number"].split()
        return int(words[0]) if words[0].isdigit() else sum(_NUMBERS[word] for word in words)

    interval = seconds(interval_matches[0])
    duration = max(30, interval * 4)
    if duration_matches:
        match = duration_matches[0]
        duration = seconds(match) * (60 if match["unit"] == "минут" else 1)
    return make_rule(targets.pop(), interval, duration)


def make_rule(device, interval, duration):
    if (type(device) is not str or device not in DEVICES or type(interval) is not int
            or type(duration) is not int or not (1 <= interval <= 30 and interval * 2 <= duration <= 120)):
        return None
    return TimedRule(device, interval, duration)


class TimedDeviceRunner:
    def __init__(self, board):
        self._board = board
        self._lock = threading.Lock()
        self._stop = None
        self._id = 0
        self._deadline = None
        self._status = {"id": 0, "active": False, "phase": "idle"}

    def snapshot(self):
        with self._lock:
            remaining = max(0, math.ceil(self._deadline - time.monotonic())) if self._deadline else None
            return {**self._status, "remaining": remaining}

    def start(self, rule):
        with self._lock:
            if self._stop is not None:
                return False, "Уақыттық пәрмен орындалып жатыр."
            board = self._board.get_snapshot()
            if not board["connected"]:
                return False, "Мектеп тақшасы қосылмаған."
            if board.get("work_enabled") and board.get("demo_mode") not in {"idle", "manual"}:
                return False, "Алдымен жүріп тұрған датчик сынағын тоқтатыңыз."
            stop = self._stop = threading.Event()
            self._id += 1
            self._status = {"id": self._id, **rule.as_dict(), "active": True, "phase": "starting"}
            threading.Thread(target=self._run, args=(rule, stop), daemon=True).start()
        return True, ""

    def stop(self):
        with self._lock:
            if self._stop is not None:
                self._stop.set()

    def _run(self, rule, stop):
        _, field, turn_on, turn_off = DEVICES[rule.device]
        status = "stopped"
        owns_mode = False
        try:
            ok, error = self._board.send_command("DEMO_MANUAL", allow_virtual=False)
            if not ok:
                raise RuntimeError(error)
            owns_mode = True
            for _ in range(16):
                if stop.wait(.11):
                    return
                board = self._board.get_snapshot()
                if board.get("demo_mode") == "manual" and board.get("work_enabled"):
                    break
            else:
                raise RuntimeError("Тақша қолмен басқару режимін растаған жоқ.")

            on = True
            ok, error = self._board.send_command(turn_on, allow_virtual=False)
            if not ok:
                raise RuntimeError(error)
            for _ in range(14):
                if stop.wait(.10):
                    return
                if self._board.get_snapshot().get(field):
                    break
            else:
                raise RuntimeError("Тақша құрылғының қосылғанын растаған жоқ.")

            now = time.monotonic()
            deadline = now + rule.duration
            next_switch = now + rule.interval
            next_heartbeat = now + 2
            with self._lock:
                self._deadline = deadline
                self._status.update(phase="running", on=True)

            while not stop.wait(.08):
                now = time.monotonic()
                board = self._board.get_snapshot()
                if not board["connected"] or not board.get("work_enabled") or board.get("demo_mode") != "manual":
                    raise RuntimeError("Тақшаның байланысы немесе басқару режимі өзгерді.")
                if now >= deadline:
                    status = "finished"
                    break
                if now >= next_heartbeat:
                    ok, error = self._board.send_command("DEMO_KEEPALIVE", allow_virtual=False)
                    if not ok:
                        raise RuntimeError(error)
                    next_heartbeat = now + 2
                if now >= next_switch:
                    on = not on
                    ok, error = self._board.send_command(turn_on if on else turn_off, allow_virtual=False)
                    if not ok:
                        raise RuntimeError(error)
                    next_switch += rule.interval
                    with self._lock:
                        self._status["on"] = on
        except RuntimeError as exc:
            status = "error"
            with self._lock:
                self._status["error"] = str(exc)
        finally:
            board = self._board.get_snapshot()
            if owns_mode and board.get("connected") and board.get("demo_mode") == "manual":
                self._board.send_command(turn_off, allow_virtual=False)
                self._board.send_command("WORK_STOP", allow_virtual=False)
            with self._lock:
                self._deadline = None
                self._stop = None
                self._status.update(active=False, phase=status, on=False)


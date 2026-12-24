"""Local append-only audit of application events; no raw prompts or transcripts."""
from __future__ import annotations
import json
import threading
from datetime import datetime
from pathlib import Path

class ActivityLog:
    def __init__(self, root: Path):
        self.path = root / "data" / "activity.jsonl"
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.lock = threading.RLock()

    def add(self, kind: str, title: str, status: str = "Done") -> None:
        item = {"kind": str(kind)[:32], "title": str(title)[:160],
                "status": str(status)[:48], "time": datetime.now().strftime("%d.%m.%Y %H:%M:%S")}
        with self.lock:
            with self.path.open("a", encoding="utf-8") as handle:
                handle.write(json.dumps(item, ensure_ascii=False) + "\n")

    def latest(self, limit: int = 60):
        if not self.path.is_file():
            return []
        count = max(1, min(300, int(limit)))
        with self.lock:
            # Avoid reading unlimited data into memory if this grows over years.
            # Keep at most 3000 recent lines.
            from collections import deque
            with self.path.open("r", encoding="utf-8") as handle:
                lines = deque(handle, maxlen=3000)
        out = []
        for raw in list(lines)[-count:][::-1]:
            try:
                obj = json.loads(raw)
                if isinstance(obj, dict):
                    out.append(obj)
            except (ValueError, TypeError):
                pass
        return out

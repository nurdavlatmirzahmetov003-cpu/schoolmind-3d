"""Run the existing SmartGarage_FINAL recognition models in their Python environment."""

from __future__ import annotations

import atexit
import base64
import json
import os
import queue
import re
import subprocess
import sys
import threading
from pathlib import Path
from typing import Any


class LegacyGarage:
    def __init__(self) -> None:
        default = Path.home() / "SmartGarage_FINAL"
        bundled = Path(__file__).resolve().parents[1] / "SmartGarage_FINAL"
        if bundled.is_dir():
            default = bundled
        self.root = Path(os.environ.get("SCHOOLMIND_GARAGE_DIR") or default).expanduser().resolve()
        py310 = Path(os.environ.get("LOCALAPPDATA", "")) / "Programs/Python/Python310/python.exe"
        self.python = os.environ.get("SCHOOLMIND_GARAGE_PYTHON") or str(py310 if py310.is_file() else sys.executable)
        self._lock = threading.Lock()
        self._process: subprocess.Popen | None = None
        self._responses: queue.Queue[dict[str, Any] | None] = queue.Queue()
        atexit.register(self._stop)

    @staticmethod
    def _read(process: subprocess.Popen, responses: queue.Queue) -> None:
        try:
            for line in process.stdout:
                try:
                    result = json.loads(line)
                except json.JSONDecodeError:
                    continue
                if isinstance(result, dict) and isinstance(result.get("ok"), bool):
                    responses.put(result)
        finally:
            responses.put(None)

    def _stop(self) -> None:
        process, self._process = self._process, None
        if process is None:
            return
        if process.poll() is None:
            process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
        process.stdin.close()
        process.stdout.close()

    def _start(self) -> None:
        if not (self.root / "smart_garage.py").is_file():
            raise RuntimeError("SmartGarage_FINAL бумасы табылмады. SCHOOLMIND_GARAGE_DIR баптауын қараңыз.")
        self._stop()
        env = {
            **os.environ, "PYTHONIOENCODING": "utf-8", "HF_HUB_OFFLINE": "1",
            "TRANSFORMERS_OFFLINE": "1", "ULTRALYTICS_OFFLINE": "true",
        }
        self._process = subprocess.Popen(
            [self.python, "-u", str(Path(__file__).with_name("legacy_garage_worker.py")), str(self.root)],
            cwd=self.root, env=env, text=True, encoding="utf-8",
            stdin=subprocess.PIPE, stdout=subprocess.PIPE,
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
        )
        self._responses = queue.Queue()
        threading.Thread(target=self._read, args=(self._process, self._responses), daemon=True).start()

    def analyze(self, mode: str, jpeg: bytes) -> dict[str, Any]:
        payload = json.dumps({"mode": mode, "frame": base64.b64encode(jpeg).decode("ascii")})
        with self._lock:
            if self._process is None or self._process.poll() is not None:
                self._start()
            try:
                self._process.stdin.write(payload + "\n")
                self._process.stdin.flush()
                result = self._responses.get(timeout=180)
            except (OSError, queue.Empty):
                result = None
            if result is None:
                self._stop()
                raise RuntimeError("SmartGarage_FINAL моделі жауап бермеді. Python 3.10 мен модель файлдарын тексеріңіз.")
            return result

    def voice_file(self, clip: str) -> Path | None:
        if not re.fullmatch(r"[a-z0-9_]+_[0-9]", clip):
            return None
        path = self.root / "audio" / "voice" / f"{clip}.mp3"
        return path.resolve() if path.is_file() else None

"""NOVA voice: microphone capture with automatic end-of-speech detection, Gemini speech-to-text,
and Gemini TTS (returned to the UI as WAV so the 3D avatar can animate while Nova speaks).

The microphone opens only when the user presses the mic button / hotkey or turns on hands-free mode.
Audio is kept in memory and never written to disk.
"""
from __future__ import annotations

import base64
import importlib.util
import io
import threading
import wave
from pathlib import Path

from core.gemini import CLIENT, GeminiError

RATE = 16000
BLOCK = 480  # 30 ms


def _wav(samples_int16: bytes) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(samples_int16)
    return buf.getvalue()


class VoiceService:
    def __init__(self, root: Path):
        self.root = root
        self.lock = threading.Lock()
        self.level = 0.0         # live mic level 0..1 for the UI meter
        self.state = "idle"      # idle | listening | hearing | thinking
        self._stop = threading.Event()

    @staticmethod
    def _has(*mods):
        return all(importlib.util.find_spec(m) is not None for m in mods)

    def info(self):
        mic = False
        if self._has("sounddevice"):
            try:
                import sounddevice as sd
                mic = bool(sd.query_devices(kind="input"))
            except Exception:
                mic = False
        return {"microphone": mic, "stt": mic and self._has("numpy") and CLIENT.configured(),
                "tts": CLIENT.configured(), "engine": "Gemini (Vertex AI)",
                "libs": self._has("sounddevice", "numpy")}

    def status(self):
        return {"state": self.state, "level": round(self.level, 3)}

    def stop(self):
        self._stop.set()
        return {"ok": True}

    def record(self, max_seconds=15, wait_seconds=7):
        """Record until the speaker pauses. Returns 16 kHz mono 16-bit WAV bytes, or b'' if nobody spoke."""
        import numpy as np
        import sounddevice as sd
        self._stop.clear()
        chunks, started, silent_blocks, waited = [], False, 0, 0
        noise = []
        threshold = 0.012
        self.state = "listening"
        with sd.InputStream(samplerate=RATE, channels=1, dtype="int16", blocksize=BLOCK) as stream:
            total = 0
            while total < max_seconds * RATE and not self._stop.is_set():
                block, _ = stream.read(BLOCK)
                total += BLOCK
                data = block.reshape(-1)
                rms = float(np.sqrt(np.mean((data.astype(np.float32) / 32768.0) ** 2)))
                self.level = min(1.0, rms * 12)
                if len(noise) < 10:  # first 300 ms: learn background noise
                    noise.append(rms)
                    threshold = max(0.012, float(np.mean(noise)) * 2.8)
                    chunks.append(data.tobytes())
                    continue
                if rms > threshold:
                    if not started:
                        started = True
                        self.state = "hearing"
                        chunks = chunks[-8:]  # keep ~240 ms of lead-in
                    silent_blocks = 0
                elif started:
                    silent_blocks += 1
                    if silent_blocks > 40:  # 1.2 s pause = end of phrase
                        chunks.append(data.tobytes())
                        break
                else:
                    waited += 1
                    chunks = chunks[-10:]
                    if waited * BLOCK > wait_seconds * RATE:
                        break
                chunks.append(data.tobytes())
        self.level = 0.0
        return _wav(b"".join(chunks)) if started else b""

    def listen(self, lang="en", max_seconds=15):
        if not self._has("sounddevice", "numpy"):
            return {"error": "Voice libraries missing. Run: python -m pip install -r requirements.txt"}
        if not self.lock.acquire(blocking=False):
            return {"error": "busy"}
        try:
            wav = self.record(max_seconds=max_seconds)
            if not wav:
                return {"text": "", "silence": True}
            self.state = "thinking"
            if not CLIENT.configured():
                return {"error": "Vertex AI is not connected, so speech recognition is off. Run setup_nova.bat."}
            text = CLIENT.transcribe(wav, lang)
            return {"text": text}
        except GeminiError as err:
            return {"error": f"Speech recognition failed: {err}"}
        except Exception as err:
            return {"error": f"Microphone error: {type(err).__name__}: {err}"}
        finally:
            self.state = "idle"
            self.level = 0.0
            self.lock.release()

    def speak(self, text, voice=None):
        """Gemini TTS -> base64 WAV for the UI. On failure the UI falls back to the Windows voice."""
        clean = str(text).strip()[:1200]
        if not clean:
            return {"error": "empty"}
        if not CLIENT.configured():
            return {"fallback": True}
        try:
            wav = CLIENT.tts(clean, voice=voice)
            return {"audio": base64.b64encode(wav).decode(), "mime": "audio/wav"}
        except GeminiError as err:
            return {"fallback": True, "error": str(err)[:200]}

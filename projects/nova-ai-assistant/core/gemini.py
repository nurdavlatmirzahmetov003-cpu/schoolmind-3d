"""Minimal Gemini REST client for Vertex AI (express mode API key) and Google AI Studio keys.

No SDK needed: plain HTTPS with urllib. The same JSON body works on both endpoints.
"""
from __future__ import annotations

import base64
import io
import json
import os
import shutil
import subprocess
import threading
import time
import wave
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from core import config

VERTEX_URL = "https://aiplatform.googleapis.com/v1/publishers/google/models/{model}:generateContent"
STUDIO_URL = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
PROJECT_URL = ("https://{host}/v1/projects/{project}/locations/{location}"
               "/publishers/google/models/{model}:generateContent")
NO_WINDOW = 0x08000000 if os.name == "nt" else 0


def gcloud_path():
    return shutil.which("gcloud") or shutil.which("gcloud.cmd")


def gcloud(*args, timeout=30):
    exe = gcloud_path()
    if not exe:
        raise GeminiError("Google Cloud SDK (gcloud) is not installed.", 401)
    proc = subprocess.run([exe, *args], capture_output=True, timeout=timeout, creationflags=NO_WINDOW)
    if proc.returncode != 0:
        raise GeminiError(proc.stderr.decode("utf-8", "replace").strip()[-300:] or "gcloud failed", 401)
    return proc.stdout.decode("utf-8", "replace").strip()


class GeminiError(Exception):
    def __init__(self, message, status=None):
        super().__init__(message)
        self.status = status


class Gemini:
    def __init__(self):
        self._lock = threading.Lock()
        self._mode = None          # detected endpoint: "vertex" or "studio"
        self._bad_models = set()   # models the key cannot use (404 / not allowed)
        self._cooldown = {}        # model -> time until which it is skipped (quota 429 / overload 503)
        self._token = ("", 0.0)    # cached gcloud access token

    # ---------- low level ----------
    @staticmethod
    def _key():
        return config.get("NOVA_GOOGLE_API_KEY").strip()

    def configured(self):
        if (config.get("NOVA_API_MODE") or "").lower() == "gcloud":
            return bool(config.get("NOVA_GCP_PROJECT"))
        return bool(self._key())

    def _access_token(self):
        token, expires = self._token
        if token and time.time() < expires:
            return token
        token = gcloud("auth", "print-access-token")
        self._token = (token, time.time() + 45 * 60)
        return token

    def _post(self, mode, model, body, timeout):
        headers = {"Content-Type": "application/json"}
        if mode == "gcloud":
            project = config.get("NOVA_GCP_PROJECT")
            location = config.get("NOVA_GCP_LOCATION") or "global"
            if not project:
                raise GeminiError("No Google Cloud project set. Run setup_nova.bat.", 401)
            host = "aiplatform.googleapis.com" if location == "global" else f"{location}-aiplatform.googleapis.com"
            url = PROJECT_URL.format(host=host, project=project, location=location, model=model)
            headers["Authorization"] = "Bearer " + self._access_token()
        else:
            key = self._key()
            if not key:
                raise GeminiError("No API key. Run setup_nova.bat (or: python setup_nova.py) to add it.", 401)
            project = config.get("NOVA_GCP_PROJECT")
            if mode == "vertex" and project:
                # Service-account-bound Vertex keys (AQ.…) only work on the project-scoped path.
                location = config.get("NOVA_GCP_LOCATION") or "global"
                host = "aiplatform.googleapis.com" if location == "global" else f"{location}-aiplatform.googleapis.com"
                url = PROJECT_URL.format(host=host, project=project, location=location, model=model)
            else:
                url = (VERTEX_URL if mode == "vertex" else STUDIO_URL).format(model=model)
            headers["x-goog-api-key"] = key
        req = Request(url, data=json.dumps(body, ensure_ascii=False).encode("utf-8"), method="POST",
                      headers=headers)
        try:
            with urlopen(req, timeout=timeout) as resp:
                return json.load(resp)
        except HTTPError as err:
            raw = err.read().decode("utf-8", "replace")
            try:
                message = json.loads(raw).get("error", {}).get("message", raw)
            except ValueError:
                message = raw
            if err.code == 401 and mode == "gcloud":
                self._token = ("", 0.0)
            raise GeminiError(message[:400] or f"HTTP {err.code}", err.code) from None
        except (URLError, TimeoutError, OSError) as err:
            raise GeminiError(f"Network error: {err}", None) from None

    def _modes(self):
        wanted = (config.get("NOVA_API_MODE") or "auto").lower()
        if wanted in ("vertex", "studio", "gcloud"):
            return [wanted]
        if self._mode:
            return [self._mode]
        return ["vertex", "studio"]

    def _call(self, model, body, timeout):
        last = None
        for mode in self._modes():
            try:
                result = self._post(mode, model, body, timeout)
                self._mode = mode
                return result
            except GeminiError as err:
                last = err
                # A key for the other service is rejected with 400/401/403: try the other endpoint.
                if err.status in (400, 401, 403) and not self._mode:
                    continue
                raise
        raise last or GeminiError("Gemini request failed")

    def _models(self, kind):
        if kind == "stt":  # dedicated transcription models first, then the fast model
            return [m for m in config.STT_CANDIDATES if m not in self._bad_models] + self._models("fast")
        env = {"chat": "NOVA_CHAT_MODEL", "fast": "NOVA_FAST_MODEL", "tts": "NOVA_TTS_MODEL",
               "image": "NOVA_IMAGE_MODEL"}[kind]
        cands = {"chat": config.CHAT_CANDIDATES, "fast": config.FAST_CANDIDATES,
                 "tts": config.TTS_CANDIDATES, "image": config.IMAGE_CANDIDATES}[kind]
        chosen = config.get(env)
        ordered = ([chosen] if chosen else []) + [m for m in cands if m != chosen]
        now = time.time()
        usable = [m for m in ordered if m not in self._bad_models and self._cooldown.get(m, 0) < now]
        return usable or [m for m in ordered if m not in self._bad_models] or ordered

    def generate(self, kind, body, timeout=90):
        """Call the best model of a kind ("chat", "fast", "tts"), falling back on 404."""
        last = None
        for model in self._models(kind):
            try:
                result = self._call(model, body, timeout)
                result["_model"] = model
                return result
            except GeminiError as err:
                last = err
                low = str(err).lower()
                if err.status == 404 or (err.status == 400 and ("model" in low or "support" in low)):
                    self._bad_models.add(model)
                    continue
                if err.status in (429, 503, 500) or err.status is None and "timed out" in low:
                    # Busy or out of quota: skip it for a while and use the next strongest model now.
                    self._cooldown[model] = time.time() + (600 if err.status == 429 else 90)
                    continue
                raise
        raise last or GeminiError("No Gemini model available")

    @property
    def mode(self):
        return self._mode

    # ---------- helpers ----------
    @staticmethod
    def text_of(result):
        parts = (result.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
        return "".join(p.get("text", "") for p in parts if not p.get("thought")).strip()

    def simple(self, prompt, kind="fast", system=None, json_mode=False, timeout=60):
        body = {"contents": [{"role": "user", "parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.4}}
        if system:
            body["systemInstruction"] = {"parts": [{"text": system}]}
        if json_mode:
            body["generationConfig"]["responseMimeType"] = "application/json"
        return self.text_of(self.generate(kind, body, timeout))

    def transcribe(self, wav_bytes, language="en"):
        names = {"en": "English", "ru": "Russian", "kk": "Kazakh"}
        prompt = (
            "Transcribe this voice command exactly as spoken. The user mainly speaks "
            f"{names.get(language, 'English')}, possibly mixed with English app names. "
            "Return JSON: {\"text\": \"...\"}. If there is no speech, return {\"text\": \"\"}."
        )
        body = {"contents": [{"role": "user", "parts": [
            {"inlineData": {"mimeType": "audio/wav", "data": base64.b64encode(wav_bytes).decode()}},
            {"text": prompt}]}],
            "generationConfig": {"temperature": 0, "responseMimeType": "application/json"}}
        raw = self.text_of(self.generate("stt", body, timeout=45))
        try:
            return str(json.loads(raw).get("text", "")).strip()
        except (ValueError, AttributeError):
            return raw.strip().strip('"')

    def tts(self, text, voice=None, style=None):
        """Returns WAV bytes (24 kHz mono 16-bit) spoken by a Gemini TTS voice."""
        voice = voice or config.get("NOVA_TTS_VOICE") or "Sulafat"
        # Newer TTS models read any style instruction aloud, so send only the words to speak;
        # the chosen voice (Sulafat: warm, calm) carries the tone.
        spoken = f"{style}: {text}" if style else text
        body = {"contents": [{"role": "user", "parts": [{"text": spoken}]}],
                "generationConfig": {"responseModalities": ["AUDIO"],
                                     "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}
        result = self.generate("tts", body, timeout=60)
        parts = (result.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
        for part in parts:
            data = part.get("inlineData") or part.get("inline_data")
            if data and data.get("data"):
                pcm = base64.b64decode(data["data"])
                mime = data.get("mimeType", "")
                if "wav" in mime:
                    return pcm
                rate = 24000
                if "rate=" in mime:
                    try:
                        rate = int(mime.split("rate=")[1].split(";")[0])
                    except ValueError:
                        pass
                return pcm_to_wav(pcm, rate)
        raise GeminiError("TTS model returned no audio")


def pcm_to_wav(pcm, rate=24000, channels=1, width=2):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav:
        wav.setnchannels(channels)
        wav.setsampwidth(width)
        wav.setframerate(rate)
        wav.writeframes(pcm)
    return buf.getvalue()


CLIENT = Gemini()

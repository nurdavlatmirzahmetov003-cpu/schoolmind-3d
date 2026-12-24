"""NOVA settings stored in the project's own .env file, so the whole folder is portable.

Copy the folder to another laptop and NOVA keeps its key and preferences.
The .env file holds a secret: do not publish the folder or send it to anyone.
"""
from __future__ import annotations

import os
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = ROOT / ".env"

DEFAULTS = {
    "NOVA_GOOGLE_API_KEY": "",
    # auto | vertex | studio | gcloud
    # auto = try the key on Vertex AI express first, then Google AI Studio.
    # gcloud = no key: Vertex AI through your Google Cloud login (gcloud) and project.
    "NOVA_API_MODE": "auto",
    "NOVA_GCP_PROJECT": "",
    "NOVA_GCP_LOCATION": "global",
    # Filled in automatically by setup_nova.py after probing which models the key can use.
    "NOVA_CHAT_MODEL": "",
    "NOVA_FAST_MODEL": "",
    "NOVA_TTS_MODEL": "",
    "NOVA_TTS_VOICE": "Sulafat",
    # en | ru | kk
    "NOVA_LANGUAGE": "en",
    # 1 = speak every answer aloud
    "NOVA_VOICE_REPLIES": "1",
    # 1 = safe PC actions run at once; risky shell commands always ask first
    "NOVA_AUTO_EXECUTE": "1",
    "NOVA_WAKE_WORD": "nova",
    "NOVA_CITY": "Almaty",
}

# Candidate models, strongest first. setup_nova.py keeps the first one the key accepts.
CHAT_CANDIDATES = ["gemini-3.1-pro-preview", "gemini-pro-latest", "gemini-3.8-flash", "gemini-3.5-flash",
                   "gemini-3-flash-preview", "gemini-2.5-pro"]
FAST_CANDIDATES = ["gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.5-flash", "gemini-flash-latest",
                   "gemini-3-flash-preview", "gemini-2.5-flash"]
STT_CANDIDATES = ["gemini-3.5-transcribe", "gemini-transcribe-1"]
IMAGE_CANDIDATES = ["gemini-2.5-flash-image", "gemini-3-pro-image-preview", "gemini-3.1-flash-image-preview"]
TTS_CANDIDATES = ["gemini-3.8-flash-tts", "gemini-2.5-pro-preview-tts", "gemini-2.5-pro-tts",
                  "gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts", "gemini-2.5-flash-tts"]
# Prebuilt Gemini voices (all multilingual). Calm, pleasant ones first; Sulafat (warm) is NOVA's default.
VOICES = ["Sulafat", "Despina", "Vindemiatrix", "Achernar", "Aoede", "Kore", "Leda", "Zephyr",
          "Charon", "Algieba", "Iapetus", "Schedar", "Gacrux", "Orus", "Puck", "Fenrir"]

# Web/phone version on Cloud Run: no PC control, key comes from the environment (Secret Manager).
CLOUD = os.environ.get("NOVA_CLOUD") == "1"

_lock = threading.RLock()


def _parse(text: str) -> dict:
    data = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        data[key.strip()] = value
    return data


def load() -> dict:
    with _lock:
        values = dict(DEFAULTS)
        if ENV_FILE.is_file():
            values.update(_parse(ENV_FILE.read_text(encoding="utf-8")))
        if CLOUD:
            values.update({k: os.environ[k].strip() for k in DEFAULTS if os.environ.get(k)})
        return values


def get(key: str) -> str:
    return load().get(key, DEFAULTS.get(key, ""))


def save(updates: dict) -> dict:
    """Merge updates into .env, keeping unknown keys and comments-free layout."""
    with _lock:
        values = load()
        for key, value in updates.items():
            if key in DEFAULTS:
                values[key] = str(value).replace("\n", "").replace("\r", "").strip()
        lines = ["# NOVA local settings. Contains your API key: keep this file private."]
        for key in DEFAULTS:
            lines.append(f"{key}={values.get(key, '')}")
        for key, value in values.items():
            if key not in DEFAULTS:
                lines.append(f"{key}={value}")
        ENV_FILE.write_text("\n".join(lines) + "\n", encoding="utf-8")
        return values


def public() -> dict:
    """Settings safe to show in the UI: never returns the key itself."""
    values = load()
    key = values.get("NOVA_GOOGLE_API_KEY", "")
    out = {k: v for k, v in values.items() if k != "NOVA_GOOGLE_API_KEY" and k in DEFAULTS}
    out["has_key"] = bool(key)
    out["key_hint"] = ("…" + key[-4:]) if len(key) > 8 else ""
    out["voices"] = VOICES
    return out

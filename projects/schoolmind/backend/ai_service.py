"""AYU Gemini AI Service v12.0 — Emotional Dynamic Narrator, Cause-Consequence Explainer, Voice Command Parser & Studio TTS.

Uses the official Google GenAI SDK (`google-genai >= 2.30.1`) with automatic support for both:
- Google Cloud Vertex AI Express Mode API keys (`genai.Client(vertexai=True, api_key=...)` — `aiplatform.googleapis.com`)
- Google AI Studio Developer API keys (`genai.Client(api_key=...)` — `generativelanguage.googleapis.com`)

Configured strictly with the user's paid models:
- `gemini-3.5-flash-lite` : Written chat, dynamic non-repetitive emotional greetings & sensor consequence narration, voice STT, video check.
- `gemini-3.8-flash-tts`  : Expressive, warm studio voice output (`Leda` female, `Puck` male) with WAV disk cache.
"""
from __future__ import annotations

import collections
import hashlib
import io
import json
import os
import pathlib
import random
import re
import threading
import uuid
import wave
from typing import Any, Callable, Optional

from dotenv import load_dotenv
from google import genai
from google.genai import types

from .voice_control import COMMAND_PROMPT, COMMAND_SCHEMA

CHAT_MODEL = "gemini-3.5-flash-lite"
TTS_MODEL = "gemini-3.8-flash-tts"
SUPPORTED_VOICES = ("Leda", "Puck")


def _clean_text_for_tts(text: str) -> str:
    """Strip markdown and symbols so `gemini-3.8-flash-tts` reads pure, natural Kazakh prose."""
    cleaned = re.sub(r"```[\s\S]*?```", " код блогы ", text or "")
    cleaned = re.sub(r"`([^`]+)`", r"\1", cleaned)
    cleaned = re.sub(r"[*_#~>|]+", " ", cleaned)
    cleaned = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if len(cleaned) > 900:
        cleaned = cleaned[:897].rsplit(" ", 1)[0] + "..."
    return cleaned


def _ensure_riff_wav(audio_bytes: bytes, mime_type: str = "audio/wav", sample_rate: int = 24000) -> bytes:
    """Return valid RIFF WAV bytes; wraps raw L16 PCM only if headerless."""
    if not audio_bytes:
        return b""
    if audio_bytes[:4] == b"RIFF":
        return audio_bytes
    m = re.search(r"rate=(\d+)", mime_type or "", re.IGNORECASE)
    if m:
        sample_rate = int(m.group(1))
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(audio_bytes)
    return buf.getvalue()


class AyuGeminiService:
    """Thread-safe Gemini service with `.env` hot-reload, Vertex AI / AI Studio auto-routing, and emotional narrator."""

    def __init__(self, project_root: pathlib.Path, tts_cache_dir: pathlib.Path, *,
                 tts_allowed: Optional[Callable[[], bool]] = None) -> None:
        self.project_root = project_root
        self.env_path = project_root / ".env"
        self.tts_cache_dir = tts_cache_dir
        self._tts_allowed = tts_allowed or (lambda: True)
        self.tts_cache_dir.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._api_key: str = ""
        self._vertex_client: Optional[genai.Client] = None
        self._studio_client: Optional[genai.Client] = None
        self._preferred_backend: str = "vertexai"
        self._env_mtime: float = 0.0
        self._sessions: dict[str, list[types.Content]] = {}
        self._recent_narrations: collections.deque[str] = collections.deque(maxlen=14)
        self.reload_env()

    def _check_env_hot_reload(self) -> None:
        try:
            if self.env_path.exists():
                mtime = self.env_path.stat().st_mtime
                if mtime > self._env_mtime:
                    self.reload_env()
        except Exception:
            pass

    def reload_env(self) -> bool:
        """Load GEMINI_API_KEY from local `.env` safely (never prints key)."""
        if self.env_path.exists():
            try:
                self._env_mtime = self.env_path.stat().st_mtime
            except Exception:
                pass
            load_dotenv(dotenv_path=self.env_path, override=True)
        else:
            home_env = pathlib.Path.home() / ".env"
            if home_env.exists():
                load_dotenv(dotenv_path=home_env, override=False)

        key = (os.environ.get("GEMINI_API_KEY") or "").strip().strip("\"' ")
        with self._lock:
            self._api_key = key
            if len(key) > 10:
                self._vertex_client = genai.Client(vertexai=True, api_key=key)
                self._studio_client = genai.Client(api_key=key)
                return True
            self._vertex_client = None
            self._studio_client = None
            return False

    def save_api_key_to_env(self, new_key: str) -> tuple[bool, str]:
        """Save API key exclusively to local `.env` (gitignored) and hot-reload clients."""
        cleaned = (new_key or "").strip().strip("\"' ")
        if len(cleaned) < 15:
            return False, "API кілт тым қысқа немесе қате енгізілді"

        existing_lines: list[str] = []
        if self.env_path.exists():
            for line in self.env_path.read_text(encoding="utf-8", errors="ignore").splitlines():
                if not line.strip().startswith("GEMINI_API_KEY="):
                    existing_lines.append(line)
        existing_lines.append(f"GEMINI_API_KEY={cleaned}")
        self.env_path.write_text("\n".join(existing_lines) + "\n", encoding="utf-8")
        os.environ["GEMINI_API_KEY"] = cleaned
        ok = self.reload_env()
        return ok, "GEMINI_API_KEY жергілікті .env файлына қауіпсіз сақталды және іске қосылды"

    def _call_generate_content(self, model: str, contents: Any, config: types.GenerateContentConfig, *, fallback: bool = True) -> Any:
        """Execute `models.generate_content` trying Vertex AI first with seamless AI Studio fallback."""
        self._check_env_hot_reload()
        with self._lock:
            vc = self._vertex_client
            sc = self._studio_client
            pref = self._preferred_backend

        if vc is None and sc is None:
            raise RuntimeError("GEMINI_API_KEY орнатылмаған (`>_ API Кілт` терминалы арқылы енгізіңіз)")

        candidates: list[tuple[str, genai.Client]] = []
        if pref == "vertexai":
            if vc is not None:
                candidates.append(("vertexai", vc))
            if sc is not None:
                candidates.append(("aistudio", sc))
        else:
            if sc is not None:
                candidates.append(("aistudio", sc))
            if vc is not None:
                candidates.append(("vertexai", vc))

        last_err: Optional[Exception] = None
        for mode_name, client in (candidates if fallback else candidates[:1]):
            try:
                resp = client.models.generate_content(
                    model=model,
                    contents=contents,
                    config=config,
                )
                if mode_name != pref:
                    with self._lock:
                        self._preferred_backend = mode_name
                return resp
            except Exception as exc:
                last_err = exc
                err_str = str(exc)
                if any(tok in err_str for tok in ("403", "401", "404", "PERMISSION_DENIED", "API_KEY_SERVICE_BLOCKED", "API_KEY_INVALID")):
                    continue
                raise
        assert last_err is not None
        raise last_err

    def get_status(self, current_voice: str = "Leda") -> dict[str, Any]:
        self._check_env_hot_reload()
        with self._lock:
            key = self._api_key
            configured = bool(self._vertex_client and len(key) > 10)
            masked = f"{key[:4]}••••••••{key[-4:]}" if configured else None
            backend_mode = self._preferred_backend
        return {
            "configured": configured,
            "masked_key": masked,
            "backend_mode": backend_mode,
            "chat_model": CHAT_MODEL,
            "tts_model": TTS_MODEL,
            "tts_enabled": self._tts_allowed(),
            "voice": current_voice if current_voice in SUPPORTED_VOICES else "Leda",
            "supported_voices": [
                {"id": "Leda", "label": "Leda (Әйел дауысы · Жұмсақ, эмоциялы, жағымды)"},
                {"id": "Puck", "label": "Puck (Ер дауысы · Анық, жылы, сенімді)"},
            ],
        }

    def compose_dynamic_event_speech(self, event_kind: str, payload: dict[str, Any], fallback_text: str) -> str:
        """Use `gemini-3.5-flash-lite` to craft a fresh, non-repetitive, emotionally expressive Kazakh voiceover
        that warmly greets people (asking how they are & wishing success) OR explains sensor changes & consequences!
        """
        self._check_env_hot_reload()
        with self._lock:
            has_key = bool(self._vertex_client and len(self._api_key) > 10)
            recent = list(self._recent_narrations)[-6:]
        if not has_key:
            return fallback_text

        avoid_block = ""
        if recent:
            avoid_block = "\nАЛДЫҢҒЫ АЙТЫЛҒАН СӨЙЛЕМДЕРДІ СӨЗБЕ-СӨЗ ҚАЙТАЛАМА:\n- " + "\n- ".join(recent)

        variation_seed = random.choice(
            ["шабытты әрі шынайы", "ерекше мейірімді", "көтеріңкі қуанышты", "қамқор әрі жылы", "сергек әрі әсерлі"]
        )
        prompt = (
            f"Оқиға түрі: {event_kind}\n"
            f"Нақты деректер: {json.dumps(payload, ensure_ascii=False)}\n"
            f"Эмоция реңкі: {variation_seed}.\n"
            "НҰСҚАУЛЫҚ: Тек дауыстап оқылатын 2 қысқа әрі өте табиғи қазақша сөйлем жаз (ешқандай жұлдызша, тырнақша, эмодзи қоспа!).\n"
            "- Егер бұл RFID арқылы Оқушы, Мұғалім немесе Ата-ана кіруі болса: қуанышты эмоциямен қарсы ал, қазір мектепте осы санаттан неше адам болғанын айт, міндетті түрде хал-ахуалын/көңіл-күйін жылы сұра және сәттілік тіле!\n"
            "- Егер бұл Ата-анаға QR/ЭЦҚ ескертуі болса: ата-анаға жылы сәлем беріп, баласының дәл қазір мектепте қай сабақта отырғанын қуанышпен хабарла!\n"
            "- Егер бұл датчик өзгерісі (ылғал төмендеуі, сыныптағы қатты шу дабылы, қараңғы түсуі, парковка радары, шлагбаум/реле/қақпа, көлік келуі, қауіпсіздік бұғаты) болса: не өзгергенін, жүйе қандай әрекет жасағанын және оның САЛДАРЫН (мысалы: өсімдік қурап қалмауы үшін, оқушылардың зейіні бұзылмауы үшін «Оқушылар, тынышталыңыздар!», көзді қорғау және энергия үнемдеу үшін) әсерлі эмоциямен баянда!"
            + avoid_block
        )

        cfg = types.GenerateContentConfig(
            system_instruction=(
                "Сен SchoolMind ақылды мектебінің эмоциялы, тірі дауыстық жүргізушісі AYU-сың. "
                "Тек таза, көркем, құлаққа жағымды қазақ тіліндегі дайын репликаны ғана қайтар."
            ),
        )
        try:
            resp = self._call_generate_content(CHAT_MODEL, prompt, cfg)
            txt = _clean_text_for_tts((resp.text or "").strip().strip("\"'«»"))
            if len(txt) >= 18:
                with self._lock:
                    self._recent_narrations.append(txt)
                return txt
        except Exception:
            pass
        return fallback_text

    def _build_system_instruction(self, live_context: Optional[dict[str, Any]] = None) -> str:
        ctx_block = ""
        if live_context:
            ctx_block = (
                "\n\nНАҚТЫ УАҚЫТТАҒЫ МЕКТЕП, ГАРАЖ ЖӘНЕ СЫНЫП ТЕЛЕМЕТРИЯСЫ:\n"
                + json.dumps(live_context, ensure_ascii=False, indent=2)
            )
        return (
            "Сен — AYU, «SchoolMind» ақылды мектеп, «Ақылды көлікжай» және «QR/ЭЦҚ Ақылды Сынып» біріктірілген жүйесінің "
            "эмоциялы, мейірімді дауыстық көмекшісісің. "
            "Пайдаланушының кез келген сұрағына (мектептегі оқушы/мұғалім/ата-ана саны, 10 оқушының сабаққа QR/ЭЦҚ қатысуы, "
            "датчиктердің күйі мен салдары, көлікжай, Arduino/Python немесе кез келген еркін тақырып) таза, жылы, "
            "эмоцияға бай ҚАЗАҚ тілінде жауап бер. Жауабыңды дауыстап оқуға өте жағымды етіп құрастыр."
            + ctx_block
        )

    def _get_history(self, session_id: Optional[str]) -> tuple[str, list[types.Content]]:
        sid = session_id or uuid.uuid4().hex[:16]
        with self._lock:
            hist = list(self._sessions.get(sid, []))
        return sid, hist

    def _save_turn(self, session_id: str, user_text: str, model_text: str) -> None:
        with self._lock:
            hist = list(self._sessions.get(session_id, []))
            hist.append(types.Content(role="user", parts=[types.Part.from_text(text=user_text)]))
            hist.append(types.Content(role="model", parts=[types.Part.from_text(text=model_text)]))
            if len(hist) > 20:
                hist = hist[-20:]
            self._sessions[session_id] = hist

    def chat_text(
        self,
        message: str,
        live_context: Optional[dict[str, Any]] = None,
        previous_interaction_id: Optional[str] = None,
    ) -> dict[str, Any]:
        if not (message or "").strip():
            return {"ok": False, "error": "Сұрақ мәтіні бос болмауы керек."}

        sid, history = self._get_history(previous_interaction_id)
        user_msg = message.strip()
        contents = history + [types.Content(role="user", parts=[types.Part.from_text(text=user_msg)])]
        cfg = types.GenerateContentConfig(
            system_instruction=self._build_system_instruction(live_context),
        )
        try:
            resp = self._call_generate_content(CHAT_MODEL, contents, cfg)
            reply = (resp.text or "").strip() or "Түсіндім, сұрағыңызды нақтылап жіберсеңіз."
            self._save_turn(sid, user_msg, reply)
            return {
                "ok": True,
                "model": CHAT_MODEL,
                "backend_mode": self._preferred_backend,
                "reply": reply,
                "interaction_id": sid,
            }
        except Exception as exc:
            return {"ok": False, "error": f"Gemini API қатесі ({CHAT_MODEL}): {exc}"}

    def recognize_control_audio(self, audio: bytes) -> tuple[str, str]:
        """Transcribe one microphone utterance without chat history or device context."""
        result = self._call_generate_content(
            CHAT_MODEL,
            [types.Content(role="user", parts=[types.Part.from_bytes(data=audio, mime_type="audio/wav")])],
            types.GenerateContentConfig(
                system_instruction=COMMAND_PROMPT,
                response_mime_type="application/json",
                response_schema=COMMAND_SCHEMA,
                temperature=0,
                max_output_tokens=220,
                thinking_config=types.ThinkingConfig(thinking_level=types.ThinkingLevel.MINIMAL),
                http_options=types.HttpOptions(timeout=3600, retry_options=types.HttpRetryOptions(attempts=1)),
            ),
            fallback=False,
        )
        data = json.loads(result.text or "{}")
        transcript, command = data.get("transcript"), data.get("command")
        if not isinstance(transcript, str) or not isinstance(command, str):
            raise ValueError("Invalid structured voice response")
        return transcript.strip()[:500], command

    def chat_voice_audio(
        self,
        audio_bytes: bytes,
        mime_type: str = "audio/wav",
        live_context: Optional[dict[str, Any]] = None,
        previous_interaction_id: Optional[str] = None,
    ) -> dict[str, Any]:
        """Transcribe user voice input and generate AYU's intelligent reply via `gemini-3.5-flash-lite`."""
        if not audio_bytes:
            return {"ok": False, "error": "Дыбыс жазбасы бос"}

        clean_mime = (mime_type or "audio/wav").split(";")[0].strip().lower()
        if clean_mime not in {
            "audio/wav", "audio/webm", "audio/ogg", "audio/mp3", "audio/mpeg", "audio/mp4", "audio/m4a", "audio/flac"
        }:
            clean_mime = "audio/webm"

        sid, history = self._get_history(previous_interaction_id)
        schema = {
            "type": "OBJECT",
            "properties": {
                "transcript": {
                    "type": "STRING",
                    "description": "Пайдаланушының айтқан сөзінің дәл мәтіндік транскрипциясы",
                },
                "reply": {
                    "type": "STRING",
                    "description": "AYU көмекшісінің толық, жылы әрі нақты жауабы",
                },
                "command": COMMAND_SCHEMA["properties"]["command"],
            },
            "required": ["transcript", "reply", "command"],
        }
        prompt = (
            "Transcribe the clip verbatim. Return an allowed command only for a clear action. "
            "For a command, leave reply empty; the application will report the action's actual result. "
            "For a question, use command none and reply helpfully in natural Kazakh, in at most three sentences. "
            "Do not claim you have moved a physical device."
        )
        user_turn = types.Content(
            role="user",
            parts=[
                types.Part.from_text(text=prompt),
                types.Part.from_bytes(data=audio_bytes, mime_type=clean_mime),
            ],
        )
        cfg = types.GenerateContentConfig(
            system_instruction=self._build_system_instruction(live_context) + "\n\n" + COMMAND_PROMPT,
            response_mime_type="application/json",
            response_schema=schema,
            max_output_tokens=360,
            thinking_config=types.ThinkingConfig(thinking_level=types.ThinkingLevel.MINIMAL),
            http_options=types.HttpOptions(timeout=7500, retry_options=types.HttpRetryOptions(attempts=1)),
        )
        try:
            resp = self._call_generate_content(CHAT_MODEL, history + [user_turn], cfg, fallback=False)
            parsed = json.loads((resp.text or "{}").strip())
            transcript = (parsed.get("transcript") or "").strip()
            reply = (parsed.get("reply") or "").strip()
            command = parsed.get("command")
            if transcript and reply and command == "none":
                self._save_turn(sid, transcript, reply)
            return {
                "ok": True,
                "model": CHAT_MODEL,
                "backend_mode": self._preferred_backend,
                "transcript": transcript,
                "reply": reply,
                "command": command,
                "interaction_id": sid,
            }
        except Exception as exc:
            return {"ok": False, "error": f"Дауысты өңдеу қатесі ({CHAT_MODEL}): {exc}"}

    def check_video_audio(self, media_bytes: bytes, filename: str, mime_type: str) -> dict[str, Any]:
        """Inspect a video or audio lesson file's voice clarity, transcript & sound quality (`gemini-3.5-flash-lite`)."""
        if not media_bytes:
            return {"ok": False, "error": "Медиа файл бос"}

        clean_mime = (mime_type or "video/mp4").split(";")[0].strip().lower()
        prompt = (
            f"Файл атауы: {filename}. Мына медиа/видео файлдың дауысын мұқият тексер:\n"
            "1) Дыбыс анықтығы мен сапасын бағала (фондық шу, микрофон деңгейі, түсініктілігі);\n"
            "2) Ішіндегі айтылған негізгі сөздердің қысқаша мәтінін (транскрипциясын) шығар;\n"
            "3) Дауысты жақсарту бойынша нақты ұсыныс айт. Қазақ тілінде таза әрі түсінікті жауап бер."
        )
        contents = [
            types.Content(
                role="user",
                parts=[
                    types.Part.from_text(text=prompt),
                    types.Part.from_bytes(data=media_bytes, mime_type=clean_mime),
                ],
            )
        ]
        cfg = types.GenerateContentConfig(
            system_instruction=self._build_system_instruction(),
        )
        try:
            resp = self._call_generate_content(CHAT_MODEL, contents, cfg)
            return {
                "ok": True,
                "model": CHAT_MODEL,
                "backend_mode": self._preferred_backend,
                "report": (resp.text or "").strip(),
            }
        except Exception as exc:
            return {"ok": False, "error": f"Видео дауысын тексеру қатесі ({CHAT_MODEL}): {exc}"}

    def synthesize_tts(
        self,
        text: str,
        voice: str = "Leda",
        *,
        style: str = "",
        presentation: bool = False,
    ) -> tuple[bool, Optional[pathlib.Path], str]:
        """Synthesize natural, pleasant speech using `gemini-3.8-flash-tts` (`Leda` or `Puck`) with disk WAV cache."""
        if not presentation and not self._tts_allowed():
            return False, None, "Gemini озвучкасы уақытша өшірулі"
        clean_text = _clean_text_for_tts(text)
        if not clean_text:
            return False, None, "Озвучка үшін мәтін бос"

        chosen_voice = voice if voice in SUPPORTED_VOICES else "Leda"
        cache_key = hashlib.sha256(f"v3|{TTS_MODEL}|{chosen_voice}|{style}|{clean_text}".encode("utf-8")).hexdigest()[:24]
        wav_path = self.tts_cache_dir / f"{chosen_voice.lower()}_{cache_key}.wav"
        if wav_path.exists() and wav_path.stat().st_size > 512:
            return True, wav_path, "cached"

        cfg = types.GenerateContentConfig(
            response_modalities=["AUDIO"],
            speech_config=types.SpeechConfig(
                voice_config=types.VoiceConfig(
                    prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=chosen_voice)
                )
            ),
        )
        try:
            content = clean_text
            if style:
                content = types.Content(role="user", parts=[
                    types.Part(text=clean_text, speech_metadata=types.SpeechMetadata(style=style)),
                ])
            resp = self._call_generate_content(TTS_MODEL, content, cfg)
            inline_audio = None
            for cand in getattr(resp, "candidates", None) or []:
                content = getattr(cand, "content", None)
                for part in getattr(content, "parts", None) or []:
                    if getattr(part, "inline_data", None) and getattr(part.inline_data, "data", None):
                        inline_audio = part.inline_data
                        break
                if inline_audio:
                    break

            if inline_audio is None or not inline_audio.data:
                return False, None, f"{TTS_MODEL} аудио дерек қайтармады"

            raw_bytes = inline_audio.data
            if isinstance(raw_bytes, str):
                import base64
                raw_bytes = base64.b64decode(raw_bytes)

            wav_bytes = _ensure_riff_wav(raw_bytes, getattr(inline_audio, "mime_type", "audio/wav"))
            if len(wav_bytes) < 512:
                return False, None, "Аудио файл тым қысқа"

            wav_path.write_bytes(wav_bytes)
            return True, wav_path, "generated"
        except Exception as exc:
            return False, None, f"TTS қатесі ({TTS_MODEL}): {exc}"

    def verify_live_models(self, voice: str = "Leda", live_context: Optional[dict[str, Any]] = None) -> dict[str, Any]:
        """End-to-end live verification of BOTH `gemini-3.5-flash-lite` and `gemini-3.8-flash-tts`."""
        chosen_voice = voice if voice in SUPPORTED_VOICES else "Leda"
        chat_res = self.chat_text(
            "Сәлем AYU! Бір қысқа әрі өте қуанышты сөйлеммен SchoolMind ақылды мектеп жүйесі және өз моделің дайын екенін қазақша айт.",
            live_context=live_context,
        )
        if not chat_res.get("ok"):
            return chat_res

        reply_txt = chat_res["reply"]
        ok_tts, wav_path, tts_msg = self.synthesize_tts(reply_txt, voice=chosen_voice)
        if not ok_tts or wav_path is None:
            return {"ok": False, "error": tts_msg, "reply": reply_txt}

        return {
            "ok": True,
            "backend_mode": self._preferred_backend,
            "chat_model": CHAT_MODEL,
            "tts_model": TTS_MODEL,
            "voice": chosen_voice,
            "reply": reply_txt,
            "wav_bytes": wav_path.stat().st_size,
            "tts_status": tts_msg,
            "audio_url": f"/api/ai/tts-stream/{wav_path.name}",
        }

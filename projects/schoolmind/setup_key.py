"""SchoolMind — Қауіпсіз Gemini API кілтін сақтау терминалы (`py setup_key.py`).

Бұл терминал сіздің ақылы GEMINI_API_KEY кілтіңізді жұлдызшамен (`*`) жасырып қабылдап,
тек компьютеріңіздегі жергілікті `S:\\SchoolMind\\.env` файлына (`.gitignore` арқылы қорғалған)
сақтайды. Қосулы тұрған `http://127.0.0.1:5000` сайты кілтті сол мезетте автоматты іске қосады!
"""
from __future__ import annotations

import getpass
import os
import pathlib
import sys


def _read_masked_windows(prompt: str) -> str:
    """Read secret on Windows console showing '*' per character so Ctrl+V paste is clearly visible."""
    if os.name != "nt" or not sys.stdin.isatty():
        return getpass.getpass(prompt)
    try:
        import msvcrt
    except ImportError:
        return getpass.getpass(prompt)

    sys.stdout.write(prompt)
    sys.stdout.flush()
    chars: list[str] = []
    while True:
        ch = msvcrt.getwch()
        if ch in ("\r", "\n"):
            sys.stdout.write("\n")
            sys.stdout.flush()
            return "".join(chars)
        if ch == "\x03":  # Ctrl+C
            raise KeyboardInterrupt
        if ch in ("\x08", "\x7f"):  # Backspace
            if chars:
                chars.pop()
                sys.stdout.write("\b \b")
                sys.stdout.flush()
        elif ch == "\x00" or ch == "\xe0":
            # Function/arrow key prefix — consume second code
            msvcrt.getwch()
        elif ord(ch) >= 32:
            chars.append(ch)
            sys.stdout.write("*")
            sys.stdout.flush()


def main() -> None:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

    root = pathlib.Path(__file__).resolve().parent
    env_file = root / ".env"

    print("=" * 68)
    print("  SchoolMind · AYU Gemini AI Қауіпсіз Кілт Терминалы (.env)")
    print("  • Чат / Дауыстық STT / Видео: gemini-3.5-flash-lite")
    print("  • Эмоциялы таза озвучка:      gemini-3.8-flash-tts (Leda / Puck)")
    print("=" * 68)

    if env_file.exists():
        has_key = any(
            line.strip().startswith("GEMINI_API_KEY=") and len(line.split("=", 1)[1].strip()) > 10
            for line in env_file.read_text(encoding="utf-8", errors="ignore").splitlines()
        )
        if has_key:
            print("✓ Қазіргі уақытта .env файлында сақталған GEMINI_API_KEY бар.")
            print("  Жаңа кілт енгізсеңіз, ескісі жаңартылады (бос қалдыру үшін Enter басыңыз).\n")

    try:
        secret = _read_masked_windows("🔑 GEMINI_API_KEY кілтін қойып (Ctrl+V), Enter басыңыз > ").strip()
    except (EOFError, KeyboardInterrupt):
        print("\nТоқтатылды.")
        return

    secret = secret.strip("\"' ")
    if not secret:
        print("Өзгеріс енгізілген жоқ.")
        return

    if len(secret) < 15:
        print("⚠ Ескерту: Енгізілген кілт тым қысқа көрінеді. Қайта тексеріп көріңіз.")
        return

    lines: list[str] = []
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8", errors="ignore").splitlines():
            if not line.strip().startswith("GEMINI_API_KEY="):
                lines.append(line)
    lines.append(f"GEMINI_API_KEY={secret}")
    env_file.write_text("\n".join(lines) + "\n", encoding="utf-8")

    masked = f"{secret[:4]}••••••••{secret[-4:]}"
    print(f"\n✅ GEMINI_API_KEY ({masked}) сәтті сақталды: {env_file}")
    print("🔒 Кілт .gitignore арқылы қорғалған (GitHub-қа ешқашан жүктелмейді).")
    print("🚀 Қосулы тұрған http://127.0.0.1:5000/#verify сайты кілтті автоматты іске қосты!")


if __name__ == "__main__":
    main()

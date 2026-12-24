"""NOVA // connect Gemini on Vertex AI. Run in a terminal:

    python setup_nova.py            # choose: Google Cloud login (no key) or paste an API key
    python setup_nova.py --check    # re-test what is saved

Everything is saved to .env in this folder (the key is never printed back in full).
"""
from __future__ import annotations

import getpass
import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from core import config  # noqa: E402
from core.gemini import CLIENT, GeminiError, gcloud, gcloud_path  # noqa: E402

CYAN, GREEN, RED, YEL, DIM, END = "\033[96m", "\033[92m", "\033[91m", "\033[93m", "\033[2m", "\033[0m"


def probe(model, mode, tts=False):
    if tts:
        body = {"contents": [{"role": "user", "parts": [{"text": "Say: ready."}]}],
                "generationConfig": {"responseModalities": ["AUDIO"],
                                     "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "Sulafat"}}}}}
    else:
        body = {"contents": [{"role": "user", "parts": [{"text": "Reply with the word OK."}]}]}
    try:
        CLIENT._post(mode, model, body, timeout=60)
        return True, ""
    except GeminiError as err:
        return False, f"{err.status}: {str(err)[:110]}"


def pick(cands, mode, tts=False):
    for model in cands:
        ok, why = probe(model, mode, tts)
        print(f"  {model:30} {GREEN + 'OK' + END if ok else DIM + why + END}")
        if ok:
            return model
    return ""


def finish(mode):
    """Probe models for a working connection mode and save the best ones."""
    CLIENT._mode = mode
    print("\nFast model (voice transcription, quick tasks)…")
    fast = pick(config.FAST_CANDIDATES, mode)
    if not fast:
        return False
    print("\nStrongest chat model…")
    chat = pick(config.CHAT_CANDIDATES, mode) or fast
    print("\nBest voice (TTS) model…")
    tts = pick(config.TTS_CANDIDATES, mode, tts=True)
    config.save({"NOVA_API_MODE": mode, "NOVA_CHAT_MODEL": chat, "NOVA_FAST_MODEL": fast,
                 "NOVA_TTS_MODEL": tts, "NOVA_TTS_VOICE": config.get("NOVA_TTS_VOICE") or "Sulafat"})
    print(f"\n{GREEN}NOVA is connected.{END}")
    label = {"vertex": "Vertex AI (API key)", "studio": "Google AI Studio (API key)",
             "gcloud": f"Vertex AI (project {config.get('NOVA_GCP_PROJECT')})"}[mode]
    print(f"  Service : {label}\n  Chat    : {chat}\n  Fast    : {fast}")
    print(f"  Voice   : {tts or 'not available, NOVA will use the Windows voice'}"
          f"  ({config.get('NOVA_TTS_VOICE')})")
    print("\nStart NOVA with start_nova.bat\n")
    return True


def try_key(key):
    """Save a key and test it on Vertex AI express, then AI Studio. Returns the working mode or None."""
    config.save({"NOVA_GOOGLE_API_KEY": key, "NOVA_CHAT_MODEL": "", "NOVA_FAST_MODEL": "", "NOVA_TTS_MODEL": ""})
    CLIENT._mode = None
    for mode in ("vertex", "studio"):
        label = "Vertex AI express" if mode == "vertex" else "Google AI Studio"
        for model in config.FAST_CANDIDATES:
            ok, why = probe(model, mode)
            if ok or not why.startswith("404"):
                break
        print(f"  {label:20} {GREEN + 'OK' + END if ok else DIM + why + END}")
        if ok:
            return mode
    return None


# ---------------- option 3: newest saved key across all projects, tested automatically ----------------
def setup_newest_key():
    import json as _json
    if not gcloud_path():
        print(f"{RED}Google Cloud SDK (gcloud) is not installed.{END}")
        return False
    try:
        projects = gcloud("projects", "list", "--format=value(projectId)", timeout=60).split()
    except GeminiError as err:
        print(f"{RED}Could not list projects: {err}{END}")
        return False
    print(f"\nReading API keys from {len(projects)} projects…")
    found = []
    for project in projects:
        try:
            raw = gcloud("services", "api-keys", "list", f"--project={project}", "--format=json", timeout=60)
            for k in _json.loads(raw or "[]"):
                found.append({"project": project, "name": k.get("name", ""),
                              "label": k.get("displayName") or k.get("name", "").rsplit("/", 1)[-1],
                              "created": k.get("createTime", ""), "updated": k.get("updateTime", "")})
        except (GeminiError, ValueError):
            print(f"  {DIM}{project}: no access to keys{END}")
    if not found:
        print(f"{RED}No API keys found.{END}")
        return False
    found.sort(key=lambda k: k["updated"] or k["created"], reverse=True)
    print("\nNewest keys first:")
    for i, k in enumerate(found[:12], 1):
        when = (k["updated"] or k["created"])[:16].replace("T", " ")
        print(f"  {i:2}. {when}  {k['label']:22} {DIM}{k['project']}{END}")
    print("\nTesting from the newest one…")
    for k in found:
        try:
            key = gcloud("services", "api-keys", "get-key-string", k["name"], "--format=value(keyString)",
                         timeout=60).strip()
        except GeminiError:
            continue
        if not key:
            continue
        print(f"\n{CYAN}{k['label']}{END} ({k['project']}, {k['created'][:10]}): {key[:3]}…{key[-6:]}")
        config.save({"NOVA_GCP_PROJECT": k["project"], "NOVA_GCP_LOCATION": "global"})
        mode = try_key(key)
        if mode:
            print(f"{GREEN}This key works.{END} Saved to .env")
            return finish(mode)
    print(f"{RED}None of the saved keys were accepted.{END}")
    return False


# ---------------- (old) fetch a chosen key from one project ----------------
def setup_cloud_key():
    project = login_and_project()
    if not project:
        return False
    print(f"\nLooking for API keys in project '{project}'…")
    try:
        raw = gcloud("services", "api-keys", "list", f"--project={project}",
                     "--format=value(name,displayName,uid)", timeout=60)
    except GeminiError as err:
        print(f"{RED}Could not list API keys: {err}{END}")
        return False
    keys = []
    for line in raw.splitlines():
        cols = line.split("\t")
        if cols and cols[0]:
            keys.append((cols[0], cols[1] if len(cols) > 1 and cols[1] else cols[0].rsplit("/", 1)[-1]))
    if not keys:
        print(f"{YEL}No API keys in this project.{END}")
    for i, (_, label) in enumerate(keys, 1):
        print(f"  {i}. {label}")
    if keys:
        answer = input("Which key? number [1]: ").strip() or "1"
        if answer.isdigit() and 0 < int(answer) <= len(keys):
            name, label = keys[int(answer) - 1]
            try:
                key = gcloud("services", "api-keys", "get-key-string", name, "--format=value(keyString)", timeout=60)
            except GeminiError as err:
                print(f"{RED}Could not read the key: {err}{END}")
                key = ""
            if key:
                print(f"Key '{label}' fetched: {key[:3]}…{key[-4:]}  ({len(key)} characters), saved to .env")
                mode = try_key(key.strip())
                if mode:
                    return finish(mode)
                print(f"{YEL}Google says this saved key is not valid.{END}")
    answer = input(f"\nConnect through your Google login instead (Vertex AI, no key)? [Y/n]: ").strip().lower()
    if answer in ("", "y", "yes"):
        return connect_login(project)
    return False


# ---------------- option 1: Google Cloud login ----------------
def setup_gcloud():
    project = login_and_project()
    return connect_login(project) if project else False


def connect_login(project):
    config.save({"NOVA_API_MODE": "gcloud", "NOVA_GCP_PROJECT": project, "NOVA_GCP_LOCATION": "global"})
    CLIENT._token = ("", 0.0)
    if finish("gcloud"):
        return True
    enable = input(f"\n{YEL}The Vertex AI API may be off in '{project}'. Turn it on now? [y/N]: {END}").strip().lower()
    if enable == "y":
        subprocess.run([gcloud_path(), "services", "enable", "aiplatform.googleapis.com", "--project", project])
        return finish("gcloud")
    return False


def login_and_project():
    if not gcloud_path():
        print(f"{RED}Google Cloud SDK (gcloud) is not installed on this PC.{END}")
        return ""
    try:
        account = gcloud("auth", "list", "--filter=status:ACTIVE", "--format=value(account)")
    except GeminiError:
        account = ""
    if not account:
        print("A browser window will open: sign in with your Google account.")
        subprocess.run([gcloud_path(), "auth", "login"])
        try:
            account = gcloud("auth", "list", "--filter=status:ACTIVE", "--format=value(account)")
        except GeminiError:
            account = ""
        if not account:
            print(f"{RED}Sign-in did not finish.{END}")
            return ""
    print(f"Signed in as {GREEN}{account.splitlines()[0]}{END}")
    try:
        projects = gcloud("projects", "list", "--format=value(projectId)", timeout=60).split()
    except GeminiError as err:
        projects = []
        print(f"{DIM}Could not list projects: {err}{END}")
    current = config.get("NOVA_GCP_PROJECT")
    if not current:
        try:
            current = gcloud("config", "get-value", "project")
        except GeminiError:
            current = ""
    if projects:
        print("\nYour Google Cloud projects:")
        for i, p in enumerate(projects, 1):
            mark = f"  {YEL}(current){END}" if p == current else ""
            print(f"  {i}. {p}{mark}")
    answer = input(f"\nProject number or ID [{current or 'type it'}]: ").strip()
    project = (projects[int(answer) - 1] if answer.isdigit() and 0 < int(answer) <= len(projects)
               else answer or current)
    if not project:
        print(f"{RED}No project chosen.{END}")
        return ""
    return project


# ---------------- option 2: API key ----------------
def setup_key():
    while True:
        key = getpass.getpass("Paste your API key (hidden, Ctrl+V), then Enter (empty = back): ")
        key = key.strip().strip("\"'").replace(" ", "")
        if not key:
            return False
        print(f"Key received: {key[:3]}…{key[-4:]}  ({len(key)} characters)")
        mode = try_key(key)
        if mode:
            return finish(mode)
        print(f"\n{RED}Google rejected this key on every endpoint, so the key itself is not valid{END}\n"
              "(deleted, expired or not an API key). Make a new one:\n"
              "  console.cloud.google.com > APIs & Services > Credentials > Create credentials > API key\n"
              "  and make sure 'Vertex AI API' is enabled. Or go back and choose option 1 (no key needed).\n")


def main():
    os.system("")  # ANSI colours in Windows terminals
    print(f"\n{CYAN}NOVA // connect Gemini (Vertex AI){END}")
    if "--newest" in sys.argv:
        setup_newest_key()
        input("Press Enter to close…")
        return 0
    if "--check" in sys.argv:
        mode = config.get("NOVA_API_MODE")
        return 0 if finish(mode if mode in ("vertex", "studio", "gcloud") else "vertex") else 2
    while True:
        print("\n  1. Sign in with my Google Cloud account (Vertex AI, no key needed)")
        print("  2. Paste an API key (Vertex AI express or AI Studio)")
        print("  3. Use my newest saved API key from Google Cloud (finds and tests it automatically)")
        print("  4. Quit")
        choice = input("Choose 1-4: ").strip()
        if choice == "1" and setup_gcloud():
            break
        if choice == "2" and setup_key():
            break
        if choice == "3" and setup_newest_key():
            break
        if choice == "4" or choice.lower() in ("q", "quit", "exit"):
            break
    input("Press Enter to close…")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        print()

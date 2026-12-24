@echo off
chcp 65001 >nul
cd /d "%~dp0"
title NOVA

rem ---- 1. Python environment (created once, on a new laptop too) ----
if not exist ".venv\Scripts\python.exe" (
  echo [NOVA] First start: creating the Python environment...
  py -3.12 -m venv .venv 2>nul || py -3 -m venv .venv 2>nul || python -m venv .venv
  if not exist ".venv\Scripts\python.exe" (
    echo [NOVA] Python 3.10+ was not found. Install it from https://www.python.org/downloads/ and run this file again.
    pause
    exit /b 1
  )
  ".venv\Scripts\python.exe" -m pip install --upgrade pip >nul
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 (
    echo [NOVA] Could not install the requirements. Check the internet connection and try again.
    pause
    exit /b 1
  )
)

rem ---- 2. Vertex AI key (asked once, saved to .env in this folder) ----
findstr /r /c:"^NOVA_GOOGLE_API_KEY=..*" .env >nul 2>&1
if errorlevel 1 (
  findstr /r /c:"^NOVA_API_MODE=gcloud" .env >nul 2>&1
  if errorlevel 1 (
    echo [NOVA] No Vertex AI key yet. Opening the setup...
    ".venv\Scripts\python.exe" setup_nova.py
  )
)

rem ---- 3. Start NOVA without a console window ----
if exist ".venv\Scripts\pythonw.exe" (
  start "" ".venv\Scripts\pythonw.exe" main.py
) else (
  ".venv\Scripts\python.exe" main.py
  if errorlevel 1 pause
)

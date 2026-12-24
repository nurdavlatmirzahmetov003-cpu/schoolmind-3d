@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" py -m venv .venv
".venv\Scripts\python.exe" -c "import flet,fastapi; assert flet.__version__ == '1.0.4'; assert fastapi.__version__ == '0.115.12'" >nul 2>&1
if errorlevel 1 (
  ".venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 (pause & exit /b 1)
)
".venv\Scripts\python.exe" launch_web.py
if errorlevel 1 pause

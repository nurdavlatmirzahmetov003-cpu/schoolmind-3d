@echo off
setlocal
cd /d "%~dp0"
py -3.12 -X utf8 -u schoolmind_live_bridge.py
if errorlevel 1 pause

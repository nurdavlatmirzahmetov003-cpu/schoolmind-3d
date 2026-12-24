@echo off
chcp 65001 >nul
title SchoolMind - GEMINI_API_KEY Терминалы
cd /d "%~dp0"
py setup_key.py
echo.
pause

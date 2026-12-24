@echo off
chcp 65001 >nul
title TechnoVerse — Темір мен Код әлемі
cd /d "%~dp0"
where python >nul 2>nul
if %errorlevel%==0 (
  echo Локалды сервер іске қосылуда: http://localhost:8765
  start "" "http://localhost:8765"
  python -m http.server 8765
) else (
  start "" "%~dp0index.html"
)

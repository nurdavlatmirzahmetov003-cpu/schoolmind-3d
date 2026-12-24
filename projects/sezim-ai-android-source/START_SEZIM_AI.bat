@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ===================================================
echo   SEZIM AI платформасы іске қосылуда...
echo   Браузерде ашыңыз: http://localhost:5173
echo ===================================================
start "" http://localhost:5173
npm run dev
pause

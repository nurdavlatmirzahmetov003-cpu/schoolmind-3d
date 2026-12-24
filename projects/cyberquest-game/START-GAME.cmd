@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js kerek. https://nodejs.org saitynan ornatynyz.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Alghashqy ornatu: npm install ...
  call npm install
)
echo CyberQuest serveri men oiyny iske qosyluda...
start "CyberQuest server (5190)" cmd /k node apps\server\src\index.mjs
start "CyberQuest game (5180)" cmd /k npm run dev
timeout /t 5 >nul
start "" http://127.0.0.1:5180/
echo Brauzerde http://127.0.0.1:5180/ ashyldy. Toqtatu ushin eki terezeni zhabynyz.

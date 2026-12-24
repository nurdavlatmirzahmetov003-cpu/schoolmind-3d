@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo INFORMATIKA QUEST іске қосылуда...
where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Node.js табылмады. Терминалды жауып, қайта ашыңыз.
  pause
  exit /b 1
)
if not exist "node_modules" (
  call npm.cmd install
  if errorlevel 1 pause & exit /b 1
)
call npm.cmd run dev
pause

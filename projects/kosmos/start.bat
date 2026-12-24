@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Solaris 3D іске қосылуда: http://localhost:8000/index.html
start "" http://localhost:8000/index.html
python -m http.server 8000 --bind 127.0.0.1
pause

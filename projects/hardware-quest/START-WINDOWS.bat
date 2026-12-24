@echo off
chcp 65001 >nul
title ТехноКвест 3D — Компьютердің құрылғылары
cd /d "%~dp0"
echo ================================================================
echo   ТЕХНОКВЕСТ 3D: Компьютердің құрылғылары (Интерактивті Лаборатория)
echo ================================================================
echo.

where python >nul 2>nul
if %errorlevel%==0 (
    echo [1/2] Python табылды! Жергілікті сервер http://localhost:8765 адресінде іске қосылуда...
    start "" "http://localhost:8765"
    python -m http.server 8765 --bind 127.0.0.1
) else (
    echo [!] Python орнатылмаған — index.html тікелей браузерде ашылуда...
    start "" "%~dp0index.html"
)

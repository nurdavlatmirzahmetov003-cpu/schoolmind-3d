@echo off
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ViewStudentsJson.ps1"

@echo off
setlocal
set "QUEST_EDITOR=D:\Unity\Editors\6000.3.26f1\Editor\Unity.exe"
if not exist "%QUEST_EDITOR%" set "QUEST_EDITOR=C:\Program Files\Unity\Hub\Editor\6000.3.26f1\Editor\Unity.exe"
if not exist "%QUEST_EDITOR%" set "QUEST_EDITOR=C:\Program Files\Unity\Hub\Editor\6000.6.6f1\Editor\Unity.exe"
if not exist "%QUEST_EDITOR%" (
  echo Open Unity Hub, Add project from disk, and select this folder.
  pause
  exit /b 1
)
start "" "%QUEST_EDITOR%" -projectPath "%~dp0."
endlocal

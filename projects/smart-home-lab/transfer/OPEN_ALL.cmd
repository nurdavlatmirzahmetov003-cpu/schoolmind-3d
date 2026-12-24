@echo off
setlocal DisableDelayedExpansion
set "SMART_HOME_SCENES=%~dp0"
set "SMART_HOME_COPPELIA_EXE=%~1"
powershell.exe -NoLogo -NoProfile -STA -Command ^
  "$ErrorActionPreference='Stop';" ^
  "$root=$env:SMART_HOME_SCENES; $app=$env:SMART_HOME_COPPELIA_EXE;" ^
  "if (-not $app) { $app=(Get-Process -Name coppeliaSim -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Path) };" ^
  "if (-not $app) { $app=(Get-Command coppeliaSim.exe -ErrorAction SilentlyContinue | Select-Object -First 1 -ExpandProperty Source) };" ^
  "if (-not $app) { Add-Type -AssemblyName System.Windows.Forms; $dialog=New-Object System.Windows.Forms.OpenFileDialog; $dialog.Title='Select your CoppeliaSim executable'; $dialog.Filter='CoppeliaSim (coppeliaSim.exe)|coppeliaSim.exe'; if ($dialog.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { exit 0 }; $app=$dialog.FileName };" ^
  "$addon=Join-Path $root 'Open_Scenes.lua';" ^
  "$arguments=@(('-a'+[char]34+$addon+[char]34));" ^
  "Start-Process -FilePath $app -ArgumentList $arguments -WorkingDirectory (Split-Path -Parent $app) -WindowStyle Normal"
if errorlevel 1 pause

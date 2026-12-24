$ErrorActionPreference = "Stop"

$adb = Join-Path $env:LOCALAPPDATA "Android\Sdk\platform-tools\adb.exe"
$package = "com.example.studentdigitalprofile"
$out = Join-Path $PSScriptRoot "students-from-device.json"

if (-not (Test-Path -LiteralPath $adb)) {
    Write-Host "adb.exe not found: $adb"
    Write-Host "Install Android SDK Platform Tools from Android Studio."
    Read-Host "Press Enter"
    exit 1
}

& $adb devices
Write-Host ""
Write-Host "Pulling local JSON database..."

$json = & $adb exec-out run-as $package cat files/students.json
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($json) -or -not $json.TrimStart().StartsWith("{")) {
    Write-Host ""
    Write-Host "students.json was not found or is empty. Open the app and register at least one account."
    Read-Host "Press Enter"
    exit 1
}

$json | Set-Content -LiteralPath $out -Encoding UTF8
Write-Host "Ready: $out"
Start-Process notepad.exe $out

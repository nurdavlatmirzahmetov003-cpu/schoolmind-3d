$ErrorActionPreference = 'Stop'
$projectPath = $PSScriptRoot
$sdkPath = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
if (!(Test-Path -LiteralPath $sdkPath)) {
    if ($env:ANDROID_HOME) { $sdkPath = $env:ANDROID_HOME }
    else { throw 'Install Android SDK 36 with Android Studio first.' }
}
$sdkProperty = 'sdk.dir=' + $sdkPath.Replace('\','/')
Set-Content -LiteralPath (Join-Path $projectPath 'local.properties') -Value $sdkProperty -Encoding ASCII
if (!$env:JAVA_HOME) {
    $jdk = Get-ChildItem -LiteralPath 'C:\Program Files\Eclipse Adoptium' -Directory -ErrorAction SilentlyContinue | Where-Object Name -Like 'jdk-17*' | Select-Object -First 1
    if ($jdk) { $env:JAVA_HOME = $jdk.FullName }
}
$buildPath = $projectPath
if ($projectPath -match '[^\x00-\x7F]') {
    $buildPath = Join-Path (Join-Path $env:PUBLIC 'Documents') ('CyberLogicQuest-' + [guid]::NewGuid().ToString('N').Substring(0,8))
    New-Item -ItemType Junction -Path $buildPath -Target $projectPath | Out-Null
    Write-Host "ASCII build path: $buildPath"
}
Push-Location -LiteralPath $buildPath
try {
    & .\gradlew.bat :app:assembleDebug :app:testDebugUnitTest :app:lintDebug --console=plain
    if ($LASTEXITCODE -ne 0) { throw 'Gradle build failed. See output above.' }
    New-Item -ItemType Directory -Force output | Out-Null
    Copy-Item -LiteralPath 'app\build\outputs\apk\debug\app-debug.apk' -Destination 'output\Cyber-Logic-Quest.apk'
    Write-Host 'Ready: output\Cyber-Logic-Quest.apk'
} finally { Pop-Location }

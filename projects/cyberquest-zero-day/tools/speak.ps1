param([Parameter(Mandatory=$true)][string]$RequestPath)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$speechRequest = Get-Content -LiteralPath $RequestPath -Raw -Encoding UTF8 | ConvertFrom-Json
$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $voice = $synth.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -like 'en-*' } | Sort-Object { if ($_.VoiceInfo.Name -like '*Zira*') { 0 } else { 1 } } | Select-Object -First 1
    if (-not $voice) { throw 'An English Windows speech voice is required.' }
    $synth.SelectVoice($voice.VoiceInfo.Name)
    $synth.Rate = 0
    $synth.SetOutputToWaveFile([string]$speechRequest.path)
    $synth.Speak([string]$speechRequest.text)
} finally { $synth.Dispose() }

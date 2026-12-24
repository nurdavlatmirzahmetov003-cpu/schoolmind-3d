@echo off
for %%I in ("%~dp0..") do subst S: "%%~fI" >nul 2>&1
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
cd /d S:\StudentDigitalProfile
call gradlew.bat assembleDebug test

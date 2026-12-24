@echo off
echo ========================================================
echo   CityRider 3D: Android Studio 90 FPS Game Build
echo ========================================================
set "JAVA_HOME=C:\Program Files\Android\Android Studio\jbr"
set "ANDROID_HOME=C:\Users\USER\AppData\Local\Android\Sdk"
echo Compiling and assembling APK...
call gradlew.bat assembleDebug
if %ERRORLEVEL% equ 0 (
    echo.
    echo [SUCCESS] APK built successfully!
    echo File: app\build\outputs\apk\debug\app-debug.apk
) else (
    echo.
    echo [ERROR] Build failed.
)
pause

# Driving and Rendering Update

- Fixed screen-relative steering at every heading, including reverse.
- Bicycle steering model with speed-dependent wheel angle, brake-to-stop,
  P/R/N/D selector with stationary shift interlock, and 120 Hz fixed simulation steps.
- Rounded sedan body and sloped cabin meshes with smooth normals, reflective glass,
  metallic paint, detailed wheels, procedural asphalt, window facades, distance haze,
  projected ground shadows, and lower chase camera.
- Static city geometry is batched by material and color and retained in GPU buffers.
- Cached bitmap wheel and pedals replace driving buttons. Foot controls remain separate.
- Offline lobby photograph, credited in ASSET_CREDITS.md.

The models remain procedural prototypes, not scanned vehicles or GTA IV assets.
The projected shadows do not provide full scene self-shadowing.
The 90 Hz surface request is a target, not a performance guarantee.

## Project Drive

S: is a virtual alias for this project folder. Mount-S.cmd restores it after reboot
when S: is free. It does not change or format a physical disk.

## Regression Verification

Build: gradlew.bat assembleDebug assembleDebugAndroidTest :app:lintDebug

Install both debug APKs, then run:

adb shell am instrument -w com.nurik.cityracer90.test/com.nurik.cityracer90.DrivingRegressionRunner

Expected result: PASS: 20 steering, projection, braking and gearbox checks.

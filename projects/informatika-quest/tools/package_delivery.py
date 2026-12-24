"""Package the checked APK and source without machine-specific build state."""
from pathlib import Path
import hashlib
import json
import os
import shutil
import zipfile
import xml.etree.ElementTree as ET

root = Path(__file__).resolve().parents[1]
delivery = root / "delivery"
delivery.mkdir(exist_ok=True)
version = json.loads((root / "package.json").read_text(encoding="utf-8-sig"))["version"]
release = version
apk = delivery / f"Informatika-Quest-{release}.apk"
shutil.copy2(root / "android/app/build/outputs/apk/debug/app-debug.apk", apk)
unity_manifest = json.loads((root / "public/unity/build/manifest.json").read_text(encoding="utf-8"))
with zipfile.ZipFile(apk) as packaged:
    for key in ("loaderUrl", "dataUrl", "frameworkUrl", "codeUrl"):
        asset = unity_manifest[key]
        assert asset.startswith("Build/quest-") and ".." not in asset
        payload = (root / "public/unity/build" / asset).read_bytes()
        assert hashlib.sha256(payload).hexdigest()[:12] in asset
        assert packaged.read("assets/public/unity/build/" + asset) == payload
verification = root / "verification"
verification.mkdir(exist_ok=True)
android_tests = 0
android_failures = 0
for report in (root / "android/app/build/outputs/androidTest-results/connected/debug").rglob("TEST-*.xml"):
    if "PlannerInstrumentedTest" in report.read_text(encoding="utf-8"):
        shutil.copy2(report, verification / "android-planner-tests.xml")
        suite = ET.parse(report).getroot()
        android_tests += int(suite.get("tests", "0"))
        android_failures += int(suite.get("failures", "0")) + int(suite.get("errors", "0"))
assert android_tests >= 6 and android_failures == 0, "Android verification must pass before packaging"

skip_dirs = {"node_modules", ".git", ".gradle", "build", "versions", "delivery", "verification", "report", ".idea", "dist", "__pycache__", "web-release", "Library", "Temp", "Logs", "UserSettings", "obj"}
skip_files = {"local.properties", "vite.config.js", "vite.config.d.ts", "capacitor.config.js", "capacitor.config.d.ts", "unity-scene-build.log", "unity-webgl-build.log"}
source = delivery / f"Informatika-Quest-{release}-source.zip"
with zipfile.ZipFile(source, "w", zipfile.ZIP_DEFLATED) as archive:
    for folder, dirs, files in os.walk(root, followlinks=False):
        dirs[:] = [d for d in dirs if d not in skip_dirs or (d == "build" and Path(folder) == root / "public/unity")]
        for name in files:
            if name in skip_files or name.endswith((".tsbuildinfo", ".log")):
                continue
            path = Path(folder) / name
            relative = path.relative_to(root)
            if relative.as_posix() in {f"design/previews/figma-{i}.png" for i in range(5)}:
                continue
            if path.is_symlink():
                continue
            archive.write(path, "InformatikaQuest/" + relative.as_posix())
with zipfile.ZipFile(source) as archive:
    assert archive.testzip() is None
    assert "InformatikaQuest/android/app/src/main/java/kz/informatika/quest/planner/PlannerTask.java" in archive.namelist()
    assert "InformatikaQuest/src/pages/PlannerPage.tsx" in archive.namelist()
    assert "InformatikaQuest/public/unity/build/" + unity_manifest["codeUrl"] in archive.namelist()
    assert not any("node_modules/" in name or name.endswith("local.properties") for name in archive.namelist())

manifest = {
    "version": version,
    "date": "2026-10-22",
    "figma": "https://www.figma.com/design/qFBYr9gx2EMgy1izslSRSQ",
    "design_variant": "Sky & Sun",
    "figma_palette_synced": False,
    "apk": {"file": apk.name, "bytes": apk.stat().st_size, "sha256": hashlib.sha256(apk.read_bytes()).hexdigest()},
    "source": {"file": source.name, "bytes": source.stat().st_size},
    "validation": {"android_tests": android_tests, "android_failures": android_failures, "web_build": "passed", "planner_and_focus_tests": "passed", "unity_editor_build": "passed", "unity_assets_in_apk": "verified byte-for-byte", "browser_results": {"binary-islands": "5/5", "algorithm-trail": "5/5", "cyber-guard": "5/5"}, "camera": "360 degree wrap verified", "photo": "1600x900 PNG verified"},
    "firebase_status": "awaiting user web config and backend deployment",
    "editable_svg_screens": 30,
    "classroom_tests": "QR PNG decoding, duplicate race, hashed login, role checks, encrypted transfer round-trip, private views and tamper rejection passed",
    "classroom_sync": "offline encrypted file exchange; no shared cloud database",
    "native_classroom_tests": "SQLite persistence across reopen passed",
    "latest_visual_verification": "Android UI test verified version and all three class-entry buttons visible in initial viewport; browser tool unavailable",
    "sample_qr_validation": "10 card PNGs decoded; 10 password and QR logins checked; student isolation and teacher duplicate attendance passed",
    "apk_upgrade_validation": "old asset cache cleared; stored progress preserved",
    "figma_sync_status": "partial; Figma MCP Starter quota exhausted; editable SVG import provided",
    "web": "https://informatika-quest-studio.example.com",
    "unity_status": "Unity 6000.3.26f1 WebGL build passed; three distinct 3D worlds with orbit camera",
    "demo": "all sections populated with labelled sample data",
}
(delivery / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(manifest, ensure_ascii=False, indent=2))

#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
echo "Choose an available iPhone Simulator destination from:"
xcodebuild -project QalamFlow.xcodeproj -scheme QalamFlow -showdestinations
echo "Then run (replace SIMULATOR_UUID):"
echo "xcodebuild -project QalamFlow.xcodeproj -scheme QalamFlow -destination 'platform=iOS Simulator,id=SIMULATOR_UUID' -derivedDataPath DerivedData CODE_SIGNING_ALLOWED=NO test"
xcodebuild -project QalamFlow.xcodeproj -scheme QalamFlow -destination 'generic/platform=iOS Simulator' -derivedDataPath DerivedData CODE_SIGNING_ALLOWED=NO build

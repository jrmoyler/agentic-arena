#!/bin/bash
# CI entry point for a Mac with Xcode, Node and available iPhone/iPad simulators.
set -euo pipefail
cd "$(dirname "$0")"
npm ci
plutil -lint AgenticArena.xcodeproj/project.pbxproj Info.plist PrivacyInfo.xcprivacy
xcodebuild -project AgenticArena.xcodeproj -scheme AgenticArena \
  -configuration Release -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath DerivedData build
app="$PWD/DerivedData/Build/Products/Release-iphonesimulator/AgenticArena.app"
id=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist")
for file in Game/index.html Game/arena.js Game/art/56.webp Assets.car PrivacyInfo.xcprivacy; do
  test -s "$app/$file"
done
xcrun simctl list devices available -j > DerivedData/devices.json
for family in iPhone iPad; do
  device=$(node -e '
    const all = Object.entries(require("./DerivedData/devices.json"))
      .filter(([r]) => r.includes(".iOS-") && Number(r.split(".iOS-")[1].split("-")[0]) >= 17)
      .flatMap(([,d]) => d);
    const sim = all.find(d => d.name.startsWith(process.argv[1]));
    if(!sim) throw Error("Missing " + process.argv[1] + " simulator");
    console.log(sim.udid);
  ' "$family")
  xcrun simctl bootstatus "$device" -b
  xcrun simctl install "$device" "$app"
  data=$(xcrun simctl get_app_container "$device" "$id" data)
  for run in 1 2; do
    rm -f "$data/tmp/arena-ready"
    xcrun simctl launch --terminate-running-process "$device" "$id" -ArenaSmoke
    for ((i=0; i<40; i++)); do
      if [[ -s "$data/tmp/arena-ready" && -s "$data/Library/Application Support/arena.json" ]]; then break; fi
      sleep 0.5
    done
    xcrun simctl io "$device" screenshot "DerivedData/$family-$run.png"
    test -s "$data/tmp/arena-ready"
    node -e 'const data = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
      if (!JSON.parse(data["arena-journey-v1"]).saves) process.exit(1);' "$data/Library/Application Support/arena.json"
    xcrun simctl terminate "$device" "$id"
  done
done

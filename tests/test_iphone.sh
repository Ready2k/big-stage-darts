#!/bin/bash
# Puts the app, already built in ios/build, on a simulated iPhone, where it plays a
# match by itself (frontend/src/ios/tryout.js). Then opens it again, as a player
# would, to see that everything was kept. Mac only: .github/workflows/ios.yml.
set -e
cd "$(dirname "${BASH_SOURCE[0]}")/.."
APP="ios/build/Build/Products/Debug-iphonesimulator/Big Stage Darts.app"
ID=com.ready2k.bigstagedarts
SHOTS=ios/build/shots
mkdir -p "$SHOTS"

PHONE=$(xcrun simctl list devices available | grep -E '^ +iPhone' | head -1 | grep -oE '[0-9A-F-]{36}')
xcrun simctl boot "$PHONE" || true
xcrun simctl bootstatus "$PHONE" -b >/dev/null
trap 'xcrun simctl shutdown "$PHONE"' EXIT
xcrun simctl install "$PHONE" "$APP"
SAVED="$(xcrun simctl get_app_container "$PHONE" $ID data)/Library/Application Support/saved"

xcrun simctl launch "$PHONE" $ID -try
for i in $(seq 1 48); do
    [ "$i" = 5 ] && xcrun simctl io "$PHONE" screenshot "$SHOTS/match.png"
    [ -f "$SAVED/tryout.json" ] && break
    sleep 5
done
xcrun simctl io "$PHONE" screenshot "$SHOTS/after.png"
find "$SAVED" -type f || true
cat "$SAVED/tryout.json"; echo
grep -q '"ok":true' "$SAVED/tryout.json"
grep -q Tryout "$SAVED/arcade/match_history.json"

xcrun simctl terminate "$PHONE" $ID
xcrun simctl launch "$PHONE" $ID
sleep 25
xcrun simctl io "$PHONE" screenshot "$SHOTS/again.png"
echo "✅ The app plays, and keeps what was played"

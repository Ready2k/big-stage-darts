#!/bin/bash
# Puts the app, already built in ios/build, on a simulated iPhone and iPad, where it
# plays by itself (frontend/src/ios/tryout.js): a match in the broadcast show, and on
# the iPhone one on the upright pages first. Then opens it again, as a player would, to
# see that everything was kept. Mac only: .github/workflows/ios.yml.
set -e
cd "$(dirname "${BASH_SOURCE[0]}")/.."
APP="ios/build/Build/Products/Debug-iphonesimulator/Big Stage Darts.app"
ID=com.ready2k.bigstagearcade
SHOTS=ios/build/shots
mkdir -p "$SHOTS"

try() {     # iPhone or iPad
    local kind=$1 device saved
    device=$(xcrun simctl list devices available | grep -E "^ +$kind" | head -1 | grep -oE '[0-9A-F-]{36}')
    xcrun simctl boot "$device" || true
    xcrun simctl bootstatus "$device" -b >/dev/null
    xcrun simctl install "$device" "$APP"
    saved="$(xcrun simctl get_app_container "$device" $ID data)/Library/Application Support/saved"

    xcrun simctl launch "$device" $ID -try
    for i in $(seq 1 60); do
        [ $((i % 4)) = 0 ] && xcrun simctl io "$device" screenshot "$SHOTS/$kind-$i.png"
        [ -f "$saved/tryout.json" ] && break
        sleep 4
    done
    xcrun simctl io "$device" screenshot "$SHOTS/$kind-after.png"
    find "$saved" -type f || true
    # Shown with the run on GitHub.
    echo "::notice title=$kind::$(cat "$saved/tryout.json")"
    grep -q '"ok":true' "$saved/tryout.json"
    grep -q '"winner"' "$saved/arcade/match_history.json"

    xcrun simctl terminate "$device" $ID
    xcrun simctl launch "$device" $ID
    sleep 25
    xcrun simctl io "$device" screenshot "$SHOTS/$kind-again.png"
    xcrun simctl shutdown "$device"
    echo "✅ The app plays on an $kind, and keeps what was played"
}

for kind in "${@:-iPhone}"; do try "$kind"; done

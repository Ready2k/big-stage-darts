#!/bin/bash
# Temporary: what a simulated iPad does with the window.
ID=com.ready2k.bigstagedarts; B=Build/Products/Debug-iphonesimulator
V=$1
D=$(xcrun simctl create "p-$V" "iPad Pro 11-inch (M5)")
look() { sleep "$2"; xcrun simctl io "$D" screenshot /tmp/$V.png >/dev/null 2>&1; sips -Z 420 -s format jpeg -s formatOptions 45 /tmp/$V.png --out /tmp/$V.jpg >/dev/null
  echo "SHOT $V-$1 $(base64 -i /tmp/$V.jpg | tr -d '\n')"; echo "WIN $V-$1 $(cat "$(xcrun simctl get_app_container "$D" $ID data)/Documents/window.txt" 2>&1)"; }
put() { xcrun simctl terminate "$D" $ID 2>/dev/null; xcrun simctl install "$D" "/tmp/$1/$B/Big Stage Darts.app"; xcrun simctl launch "$D" $ID >/dev/null; }
spin() { osascript -e 'tell application "Simulator" to activate' -e 'delay 1' -e "tell application \"System Events\" to key code $1 using command down" 2>&1; }
xcrun simctl boot "$D"; xcrun simctl bootstatus "$D" -b >/dev/null
open -a Simulator --args -CurrentDeviceUDID "$D"; sleep 25; spin 124; sleep 3
put $V; look 0fresh 25; xcrun simctl uninstall "$D" $ID
put old; look 1old 12
put now; look 2now 12
put $V; look 3over-early 6; look 3over 14
xcrun simctl terminate "$D" $ID; xcrun simctl launch "$D" $ID >/dev/null; look 4again 15
spin 123; look 5upright 6; spin 124; look 6back 6
xcrun simctl uninstall "$D" $ID; put $V; look 7deleted-first 20
xcrun simctl shutdown "$D"; osascript -e 'quit app "Simulator"'; sleep 3

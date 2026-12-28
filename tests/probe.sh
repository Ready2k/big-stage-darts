#!/bin/bash
# Temporary: what a simulated iPad does with the window.
ID=com.ready2k.bigstagedarts; B=Build/Products/Debug-iphonesimulator
V=$1
D=$(xcrun simctl create "p-$V" "iPad Pro 11-inch (M5)")
look() { sleep "$2"; xcrun simctl io "$D" screenshot /tmp/$V.png >/dev/null 2>&1; sips -Z 420 -s format jpeg -s formatOptions 45 /tmp/$V.png --out /tmp/$V.jpg >/dev/null
  echo "SHOT $V-$1 $(base64 -i /tmp/$V.jpg | tr -d '\n')"; echo "WIN $V-$1 $(cat "$(xcrun simctl get_app_container "$D" $ID data)/Documents/window.txt" 2>&1)"; }
put() { xcrun simctl install "$D" "/tmp/$1/$B/Big Stage Darts.app"; xcrun simctl launch "$D" $ID >/dev/null; }
xcrun simctl boot "$D"; xcrun simctl bootstatus "$D" -b >/dev/null; sleep 15
put $V; look 1fresh 25
xcrun simctl terminate "$D" $ID; xcrun simctl launch "$D" $ID >/dev/null; look 2again 15
xcrun simctl uninstall "$D" $ID; put old; look 3old 15; xcrun simctl terminate "$D" $ID
put $V; look 4over 25
xcrun simctl terminate "$D" $ID; xcrun simctl launch "$D" $ID >/dev/null; look 5over-again 15
xcrun simctl uninstall "$D" $ID; put $V; look 6deleted-first 25
xcrun simctl shutdown "$D"

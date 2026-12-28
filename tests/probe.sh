#!/bin/bash
# Temporary: the new identifier on an iPad that remembers the old window.
OLD=com.ready2k.bigstagedarts; NEW=com.ready2k.bigstagearcade; B=Build/Products/Debug-iphonesimulator
D=$(xcrun simctl create p "iPad Pro 11-inch (M5)")
look() { sleep "$2"; xcrun simctl io "$D" screenshot /tmp/s.png >/dev/null 2>&1; sips -Z 420 -s format jpeg -s formatOptions 45 /tmp/s.png --out /tmp/s.jpg >/dev/null
  echo "SHOT $1 $(base64 -i /tmp/s.jpg | tr -d '\n')"; }
put() { xcrun simctl install "$D" "/tmp/$1/$B/Big Stage Darts.app"; xcrun simctl launch "$D" $2 >/dev/null; }
spin() { osascript -e 'tell application "Simulator" to activate' -e 'delay 1' -e "tell application \"System Events\" to key code $1 using command down" 2>&1; }
xcrun simctl boot "$D"; xcrun simctl bootstatus "$D" -b >/dev/null
open -a Simulator --args -CurrentDeviceUDID "$D"; sleep 25; spin 124; sleep 3
put old $OLD; look 1old 12; xcrun simctl terminate "$D" $OLD
put now $OLD; look 2now 12; xcrun simctl terminate "$D" $OLD
put new $NEW; look 3new 20
xcrun simctl terminate "$D" $NEW; xcrun simctl launch "$D" $NEW >/dev/null; look 4again 12
put new $NEW; look 5reinstalled 15
spin 123; look 6upright 6; spin 124; look 7back 6

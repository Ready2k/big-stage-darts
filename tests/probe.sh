#!/bin/bash
# Temporary: what a simulated iPad does with the window.
ID=com.ready2k.bigstagedarts
ls -d /Applications/Xcode*; xcrun simctl list runtimes; xcrun simctl list devices available | grep iPad
D=$(xcrun simctl list devices available | grep -E "^ +iPad Pro 11" | head -1 | grep -oE '[0-9A-F-]{36}')
B=Build/Products/Debug-iphonesimulator
shot() { sleep "$2"; xcrun simctl io "$D" screenshot /tmp/s.png >/dev/null 2>&1; sips -Z 420 -s format jpeg -s formatOptions 45 /tmp/s.png --out /tmp/s.jpg >/dev/null; echo "SHOT $1 $(base64 -i /tmp/s.jpg | tr -d '\n')"; }
xcrun simctl boot "$D"; xcrun simctl bootstatus "$D" -b >/dev/null
open -a Simulator; sleep 8
osascript -e 'tell application "Simulator" to activate' -e 'delay 1' -e 'tell application "System Events" to key code 124 using command down' 2>&1
for mode in false true; do
  xcrun simctl spawn "$D" defaults write -g SBChamoisWindowingEnabled -bool $mode
  xcrun simctl spawn "$D" defaults write com.apple.springboard SBChamoisWindowingEnabled -bool $mode
  xcrun simctl spawn "$D" launchctl stop com.apple.SpringBoard; sleep 20
  for new in now fixed key; do
    xcrun simctl uninstall "$D" $ID
    xcrun simctl install "$D" "/tmp/old/$B/Big Stage Darts.app"; xcrun simctl launch "$D" $ID; shot "w$mode-$new-0old" 12
    xcrun simctl terminate "$D" $ID; xcrun simctl install "$D" "/tmp/$new/$B/Big Stage Darts.app"; xcrun simctl launch "$D" $ID -try; shot "w$mode-$new-1new" 16
    saved="$(xcrun simctl get_app_container "$D" $ID data)/Library/Application Support/saved"
    for i in $(seq 1 20); do [ -f "$saved/tryout.json" ] && break; sleep 3; done
    shot "w$mode-$new-2end" 0; echo "RESULT w$mode-$new $(cat "$saved/tryout.json")"
    xcrun simctl terminate "$D" $ID
  done
done

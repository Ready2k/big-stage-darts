#!/usr/bin/env bash
# scripts/check_cameras.sh against made-up camera lists (no Mac needed).
# Run: bash tests/test_check_cameras.sh
SCRIPT="$(cd "$(dirname "$0")/.." && pwd)/scripts/check_cameras.sh"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
failed=0
usb=0        # how many cameras the USB side shows

# check <what> <expected exit code> <camera name>...
check() {
    local what=$1 want=$2 name got
    shift 2
    {
        echo '#!/bin/sh'
        echo "cat <<'LIST'"
        printf 'Camera:\n\n'
        for name in "$@"; do printf '    %s:\n\n      Model ID: UVC Camera\n      Unique ID: 0x1\n\n' "$name"; done
        echo LIST
    } > "$TMP/system_profiler"
    {
        echo '#!/bin/sh'
        echo "cat <<'LIST'"
        i=0
        while [ $i -lt $usb ]; do
            printf '+-o IOUSBHostInterface@0  <class IOUSBHostInterface>\n    {\n      "bInterfaceSubClass" = 1\n      "bInterfaceClass" = 14\n    }\n'
            printf '+-o IOUSBHostInterface@1  <class IOUSBHostInterface>\n    {\n      "bInterfaceSubClass" = 2\n      "bInterfaceClass" = 14\n    }\n'
            i=$((i + 1))
        done
        printf '+-o Keyboard@0  <class IOUSBHostInterface>\n    {\n      "bInterfaceSubClass" = 1\n      "bInterfaceClass" = 3\n    }\n'
        echo LIST
    } > "$TMP/ioreg"
    chmod +x "$TMP/system_profiler" "$TMP/ioreg"
    PATH="$TMP:$PATH" bash "$SCRIPT" </dev/null >/dev/null 2>&1
    got=$?
    if [ "$got" -eq "$want" ]; then echo "ok    $what"; else echo "FAIL  $what (exit $got)"; failed=1; fi
}

D="Autodarts DIY Cam"
check "three darts cameras"               0 "FaceTime HD Camera" "$D" "$D #2" "$D #3"
check "one darts camera missing"          1 "FaceTime HD Camera" "$D" "$D #2"
check "another webcam doesn't fill in"    1 "Logitech C920" "$D" "$D #2"
check "three cameras with another name"   0 "MacBook Pro Camera" "USB Camera" "USB Camera #2" "USB Camera #3"
check "built-in and iPhone don't count"   1 "MacBook Pro Camera" "Sam’s iPhone Camera" "USB Camera" "USB Camera #2"
check "no cameras"                        1
usb=3
check "an empty list, but three on USB"   0
usb=2
check "an empty list, and two on USB"     1
usb=0

if ! command -v system_profiler >/dev/null; then
    if bash "$SCRIPT" </dev/null >/dev/null 2>&1; then echo "ok    skipped outside macOS"
    else echo "FAIL  skipped outside macOS"; failed=1; fi
fi
exit $failed

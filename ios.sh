#!/bin/bash
# Pack the game for the iPhone app and open it in Xcode (docs/iphone-app.md).
# Run it again after any change to the game: Xcode only packs what this makes.
set -e
cd "$(dirname "${BASH_SOURCE[0]}")/frontend"

if ! command -v npm >/dev/null; then
    echo "❌ Node.js is missing. Get it from https://nodejs.org, then run this again."
    exit 1
fi
if [ ! -d node_modules/pyodide ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
    npm install
fi
npm run build:ios -- --logLevel error
echo "✅ The game is packed in ios/web"

if [ -d /Applications/Xcode.app ] || xcode-select -p 2>/dev/null | grep -q Xcode; then
    open ../ios/BigStageDarts.xcodeproj
else
    echo "Xcode isn't installed. It is free in the Mac App Store. Then run this again."
fi

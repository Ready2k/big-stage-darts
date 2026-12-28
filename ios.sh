#!/bin/bash
# Get the newest version of the iPhone and iPad app, pack the game for it and open it in
# Xcode (docs/iphone-app.md). Run it again after any change to the game: Xcode only packs
# what this makes. ./ios.sh --no-update packs what is here.
set -e
cd "$(dirname "${BASH_SOURCE[0]}")"
PROJECT=ios/BigStageDarts.xcodeproj/project.pbxproj

# Xcode writes your signing team into a file that updates change too, and git refuses to
# update a file you have changed. So put yours aside, update, and add your changes again.
update() {
    if ! git rev-parse --abbrev-ref '@{upstream}' >/dev/null 2>&1; then
        echo "⚠️  Not updated: this copy doesn't follow a branch on GitHub."
        return
    fi
    local updated=yes
    aside=$(mktemp -d)      # not local: the trap needs it
    git show "HEAD:$PROJECT" > "$aside/before"
    cp "$PROJECT" "$aside/mine"
    trap 'cp "$aside/mine" "$PROJECT"' EXIT     # stopped halfway: put yours back
    git checkout -q HEAD -- "$PROJECT"
    git pull --ff-only --quiet || updated=no
    if ! git merge-file -p -q "$aside/mine" "$aside/before" "$PROJECT" > "$aside/both"; then
        # Both changed the same lines. Take the new file, and keep what signing needs.
        cp "$PROJECT" "$aside/both"
        local team id
        team=$(setting DEVELOPMENT_TEAM "$aside/mine")
        id=$(setting PRODUCT_BUNDLE_IDENTIFIER "$aside/mine")
        [ "$id" != "$(setting PRODUCT_BUNDLE_IDENTIFIER "$aside/before")" ] || id=      # ours, so take the new one
        if [ -n "$team" ]; then
            awk -v team="$team" '{ print } /CODE_SIGN_STYLE = / { print "\t\t\t\tDEVELOPMENT_TEAM = " team ";" }' "$aside/both" > "$aside/next"
            mv "$aside/next" "$aside/both"
        fi
        if [ -n "$id" ]; then
            sed "s/PRODUCT_BUNDLE_IDENTIFIER = .*;/PRODUCT_BUNDLE_IDENTIFIER = $id;/" "$aside/both" > "$aside/next"
            mv "$aside/next" "$aside/both"
        fi
        echo "⚠️  Your changes in Xcode clashed with the update. Your team was kept, the rest is in $aside/mine"
    fi
    trap - EXIT
    cp "$aside/both" "$PROJECT"
    if [ $updated = no ]; then
        echo "⚠️  Not updated, see above. Packing the version you have."
    fi
}

# What a setting is in a project file; the first one that isn't empty.
setting() { sed -n "s/^[[:space:]]*$1 = \(.*\);\$/\1/p" "$2" | grep -v '^""$' | head -1 || true; }

if [ "$1" != --no-update ]; then
    update
    exec ./ios.sh --no-update       # this file may be new as well
fi

if ! command -v npm >/dev/null; then
    echo "❌ Node.js is missing. Get it from https://nodejs.org, then run this again."
    exit 1
fi
cd frontend
if [ ! -d node_modules/pyodide ] || [ package-lock.json -nt node_modules/.package-lock.json ]; then
    npm install
fi
npm run build:ios -- --logLevel error
echo "✅ Packed version $(git log -1 --date=format:'%d %b %Y, %H:%M' --format='%h of %cd' 2>/dev/null || echo unknown)"

if [ -d /Applications/Xcode.app ] || xcode-select -p 2>/dev/null | grep -q Xcode; then
    open ../ios/BigStageDarts.xcodeproj
else
    echo "Xcode isn't installed. It is free in the Mac App Store. Then run this again."
fi

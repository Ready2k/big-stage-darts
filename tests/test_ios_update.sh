#!/bin/bash
# ./ios.sh updates the app without losing, or tripping over, what Xcode wrote into the
# project file. Uses made-up copies of this repository; packs nothing.
cd "$(dirname "${BASH_SOURCE[0]}")/.."
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
P=ios/BigStageDarts.xcodeproj/project.pbxproj
FAILED=0
check() { if eval "$2"; then echo "  OK    $1"; else echo "  FAIL  $1"; FAILED=1; fi; }
export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@example.com GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@example.com

# npm and Xcode are left out: these stand in for them.
mkdir "$WORK/bin"
for name in npm open xcode-select; do printf '#!/bin/sh\nexit 0\n' > "$WORK/bin/$name"; chmod +x "$WORK/bin/$name"; done
export PATH="$WORK/bin:$PATH"

start() {       # a "GitHub" copy, and a player's copy whose Xcode has a team
    rm -rf "$WORK/hub" "$WORK/mac"
    mkdir -p "$WORK/hub/$(dirname $P)" "$WORK/hub/frontend"
    cp ios.sh "$WORK/hub/"; cp $P "$WORK/hub/$P"; touch "$WORK/hub/frontend/package-lock.json"
    git -C "$WORK/hub" init -q -b app; git -C "$WORK/hub" add -A; git -C "$WORK/hub" commit -qm one
    git clone -q "$WORK/hub" "$WORK/mac"
    awk '{ print } /CODE_SIGN_STYLE = / { print "\t\t\t\tDEVELOPMENT_TEAM = ABCDE12345;" }' $P > "$WORK/mac/$P"
}
publish() { git -C "$WORK/hub" commit -qam two; }
run() { OUT=$("$WORK/mac/ios.sh" 2>&1); }
teams() { grep -c 'DEVELOPMENT_TEAM = ABCDE12345;' "$WORK/mac/$P"; }
newest() { [ "$(git -C "$WORK/mac" rev-parse HEAD)" = "$(git -C "$WORK/hub" rev-parse HEAD)" ]; }

start; run
check "nothing new: the team stays" '[ "$(teams)" = 2 ]'
check "it says which version it packed" '[[ "$OUT" == *"$(git -C "$WORK/mac" log -1 --format=%h)"* ]]'

start; sed -i.bak 's/TARGETED_DEVICE_FAMILY = .*/TARGETED_DEVICE_FAMILY = 7;/' "$WORK/hub/$P"; publish; run
check "the project file changed: updated" 'newest && [ "$(grep -c "FAMILY = 7" "$WORK/mac/$P")" = 2 ]'
check "and the team is kept" '[ "$(teams)" = 2 ]'

start; sed -i.bak 's/CODE_SIGN_STYLE = Automatic;/CODE_SIGN_STYLE = Manual;/' "$WORK/hub/$P"; publish
sed -i.bak 's/= com.ready2k.bigstagearcade;/= com.sam.darts;/' "$WORK/mac/$P"; run
check "both changed the same place: updated, no conflict marks" 'newest && [ "$(grep -c "STYLE = Manual" "$WORK/mac/$P")" = 2 ] && ! grep -q "<<<<" "$WORK/mac/$P"'
check "and the team and app name are kept" '[ "$(teams)" = 2 ] && [ "$(grep -c "= com.sam.darts;" "$WORK/mac/$P")" = 2 ]'

start; sed -i.bak 's/CODE_SIGN_STYLE = Automatic;/CODE_SIGN_STYLE = Manual;/; s/= com.ready2k.bigstagearcade;/= com.ready2k.other;/' "$WORK/hub/$P"; publish; run
check "an app name that wasn't theirs is updated" '[ "$(teams)" = 2 ] && [ "$(grep -c "= com.ready2k.other;" "$WORK/mac/$P")" = 2 ]'

start; echo '# newer' >> "$WORK/hub/ios.sh"; publish; run
check "ios.sh itself can be updated" 'newest && [[ "$OUT" == *Packed* ]]'

start; echo '# newer' >> "$WORK/hub/ios.sh"; sed -i.bak 's/TARGETED_DEVICE_FAMILY = .*/TARGETED_DEVICE_FAMILY = 7;/' "$WORK/hub/$P"; publish
git -C "$WORK/mac" fetch -q; git -C "$WORK/mac" checkout origin/app -- ios.sh 2>/dev/null; run
check "with only the new ios.sh fetched by hand, it updates the rest" 'newest && [ "$(teams)" = 2 ] && [ -z "$(git -C "$WORK/mac" diff --cached)" ]'

start; mv "$WORK/hub" "$WORK/away"; run; mv "$WORK/away" "$WORK/hub"
check "no internet: says so, and packs what is here" '[[ "$OUT" == *"Not updated"* && "$OUT" == *Packed* ]] && [ "$(teams)" = 2 ]'

[ $FAILED = 0 ] && echo "All passed."
exit $FAILED

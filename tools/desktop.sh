#!/bin/bash
# Gradient Lab desktop app (Electron + native NDI).
#   bash tools/desktop.sh dev          build the web app and run it as the desktop app
#   bash tools/desktop.sh dist         make the installer: desktop/dist/Gradient-Lab-<version>-arm64.dmg
#   bash tools/desktop.sh release      make the installer and publish it as a GitHub Release (tag v<version>),
#                                      which is what the app's "Check for Updates" looks at
# The desktop app is a snapshot of the web app: it uses whatever index.html this builds.
# Building happens in ~/.gradientlab-build because the NDI library cannot compile in a folder
# whose path has spaces or brackets (this repo lives in "Dropbox (Personal)"), and so node_modules
# stays out of Dropbox. Only the finished .dmg is copied back into desktop/dist.
set -e
cd "$(dirname "$0")/.."
ROOT="$PWD"
BUILD="$HOME/.gradientlab-build"
MODE="${1:-dev}"
VER="$(tr -d '[:space:]' < VERSION)"

bash build.sh
mkdir -p "$BUILD/app" "$BUILD/build"
cp desktop/main.js desktop/preload.js desktop/ndi-preload.js "$BUILD/"
cp desktop/build/icon.png "$BUILD/build/icon.png"

# the desktop version always matches VERSION
node -e '
  const fs = require("fs"), [src, dst, ver] = process.argv.slice(1);
  const p = JSON.parse(fs.readFileSync(src, "utf8")); p.version = ver;
  fs.writeFileSync(dst, JSON.stringify(p, null, 2) + "\n");
' desktop/package.json "$BUILD/package.json" "$VER"

# install or update dependencies only when desktop/package.json changes
if ! cmp -s desktop/package.json "$BUILD/.package.src.json" || [ ! -d "$BUILD/node_modules/electron" ]; then
  echo "Installing desktop dependencies…"
  (cd "$BUILD" && npm install --no-audit --no-fund)
  cp desktop/package.json "$BUILD/.package.src.json"
fi

echo "Copying the web app…"
node desktop/sync-app.js "$ROOT" "$BUILD/app"

case "$MODE" in
  dev)
    echo "Starting Gradient Lab $VER (desktop)…"
    (cd "$BUILD" && npx electron .)
    ;;
  dist)
    rm -rf "$BUILD/dist"
    (cd "$BUILD" && npx electron-builder --mac --arm64 --publish never)
    mkdir -p desktop/dist
    cp "$BUILD"/dist/*.dmg desktop/dist/
    echo "Installer ready:"; ls -lh desktop/dist/*"$VER"*.dmg
    ;;
  release)
    rm -rf "$BUILD/dist"
    (cd "$BUILD" && npx electron-builder --mac --arm64 --publish never)
    mkdir -p desktop/dist
    cp "$BUILD"/dist/*.dmg desktop/dist/
    DMG="desktop/dist/Gradient-Lab-$VER-arm64.dmg"
    git rev-parse "v$VER" >/dev/null 2>&1 || { echo "Tag v$VER is missing. Commit and tag the version first."; exit 1; }
    git ls-remote --exit-code --tags origin "v$VER" >/dev/null || { echo "Tag v$VER is not pushed yet. Push it first."; exit 1; }
    NOTES="$BUILD/release-notes.md"
    {
      echo "## Gradient Lab $VER for Mac (Apple silicon)"; echo
      awk -v v="$VER" '$0 ~ "^## "v" " {on=1; next} /^## [0-9]/ {on=0} on' CHANGELOG.md; echo
      cat desktop/INSTALL.md
    } > "$NOTES"
    gh release create "v$VER" "$DMG" --title "Gradient Lab $VER (desktop)" --notes-file "$NOTES"
    echo "Published: $(gh release view "v$VER" --json url -q .url)"
    ;;
  *) echo "usage: bash tools/desktop.sh dev | dist | release"; exit 1 ;;
esac

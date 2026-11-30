#!/bin/bash
# Bump the version: bash tools/bump.sh patch|minor|major
# Updates VERSION, adds a heading to CHANGELOG.md for you to fill in, and rebuilds index.html.
cd "$(dirname "$0")/.." || exit 1
part="$1"
case "$part" in patch|minor|major) ;; *) echo "Usage: bash tools/bump.sh patch|minor|major"; exit 1 ;; esac
cur="$(tr -d '[:space:]' < VERSION)"
IFS=. read -r maj min pat <<EOF
$cur
EOF
case "$part" in
  major) maj=$((maj + 1)); min=0; pat=0 ;;
  minor) min=$((min + 1)); pat=0 ;;
  patch) pat=$((pat + 1)) ;;
esac
new="$maj.$min.$pat"
echo "$new" > VERSION
today="$(date +%Y-%m-%d)"
awk -v v="$new" -v d="$today" 'BEGIN{done=0} /^## [0-9]/ && !done {print "## " v " · " d "\n\n- \n"; done=1} {print}' CHANGELOG.md > CHANGELOG.md.tmp && mv CHANGELOG.md.tmp CHANGELOG.md
bash build.sh
echo "Version $cur → $new. Write the notes under ## $new in CHANGELOG.md."

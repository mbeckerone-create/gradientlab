#!/bin/bash
# Builds index.html (one self-contained file) from src/.
# Lines like  /*@include src/x.css*/  or  //@include src/x.js  are replaced by that file.
cd "$(dirname "$0")" || exit 1
out="index.html"
: > "$out.tmp"
while IFS= read -r line || [ -n "$line" ]; do
  case "$line" in
    *@include\ *)
      f="${line#*@include }"
      f="${f%\*/}"
      f="$(echo "$f" | tr -d '[:space:]')"
      cat "$f" >> "$out.tmp"
      ;;
    *) printf '%s\n' "$line" >> "$out.tmp" ;;
  esac
done < src/shell.html
# stamp the version (from VERSION) and build date into the page
ver="$(tr -d '[:space:]' < VERSION)"
built="$(date +%Y-%m-%d)"
sed -e "s/__GL_VERSION__/$ver/g" -e "s/__GL_BUILT__/$built/g" "$out.tmp" > "$out"
rm -f "$out.tmp"
echo "Built $out v$ver ($(wc -c < "$out" | tr -d ' ') bytes)"

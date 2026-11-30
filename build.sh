#!/bin/bash
# Builds gradient-lab.html (one self-contained file) from src/.
# Lines like  /*@include src/x.css*/  or  //@include src/x.js  are replaced by that file.
cd "$(dirname "$0")" || exit 1
out="gradient-lab.html"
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
mv "$out.tmp" "$out"
echo "Built $out ($(wc -c < "$out" | tr -d ' ') bytes)"

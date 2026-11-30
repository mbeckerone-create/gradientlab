#!/bin/bash
# Makes the app logo from assets/logo-source.jpg:
#   src/logo.css  (the logo as an inline data URI, so index.html stays one file)
#   favicon.png   (the browser-tab icon)
# The whole picture is squeezed to a square so both ends of the gradient show.
cd "$(dirname "$0")/.." || exit 1
tmp="$(mktemp -d)"
sips -z 96 96 assets/logo-source.jpg --out "$tmp/logo.jpg" -s formatOptions 85 >/dev/null
sips -z 64 64 -s format png assets/logo-source.jpg --out favicon.png >/dev/null
printf ':root { --logo-img: url(data:image/jpeg;base64,%s); }\n' "$(base64 < "$tmp/logo.jpg" | tr -d '\n')" > src/logo.css
rm -rf "$tmp"
echo "Logo: src/logo.css ($(wc -c < src/logo.css | tr -d ' ') bytes), favicon.png"

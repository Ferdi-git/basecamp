#!/usr/bin/env bash
# Basecamp Lite for Linux (made for the 42 computers): under 50 KB on your disk instead of 275 MB.
# It adds Basecamp to your app menu and opens it in its own window with the Chrome or Chromium already installed.
# Offline works too, once Basecamp has been opened online. No admin rights, no FUSE.
#   Install:   bash basecamp-lite.sh
#   Remove:    bash basecamp-lite.sh --remove
set -eu
URL="https://ferdi-git.github.io/basecamp/"
BIN="$HOME/.local/bin/basecamp"
APPS="$HOME/.local/share/applications"
ICON="$HOME/.local/share/icons/basecamp.png"

if [ "${1:-}" = "--remove" ]; then
  rm -f "$BIN" "$APPS/basecamp.desktop" "$ICON"
  echo "Basecamp Lite removed. Your climb stays in your account."
  exit 0
fi

mkdir -p "$(dirname "$BIN")" "$APPS" "$(dirname "$ICON")"

# the launcher: the first Chromium-based browser found, in an app window; else the default browser
cat > "$BIN" <<EOF
#!/usr/bin/env bash
for b in google-chrome google-chrome-stable chromium chromium-browser brave-browser microsoft-edge; do
  if command -v "\$b" >/dev/null 2>&1; then exec "\$b" --app="$URL" --class=Basecamp "\$@"; fi
done
if command -v flatpak >/dev/null 2>&1; then
  for id in com.google.Chrome org.chromium.Chromium com.brave.Browser; do
    if flatpak info "\$id" >/dev/null 2>&1; then exec flatpak run "\$id" --app="$URL" --class=Basecamp "\$@"; fi
  done
fi
exec xdg-open "$URL"
EOF
chmod +x "$BIN"

# the icon (from the site; the menu entry still works without it)
if command -v curl >/dev/null 2>&1; then curl -fsSL "${URL}icons/icon-192.png" -o "$ICON" || true
elif command -v wget >/dev/null 2>&1; then wget -q "${URL}icons/icon-192.png" -O "$ICON" || true
fi

cat > "$APPS/basecamp.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Basecamp
Comment=Climb one mountain with every skill you learn
Exec="$BIN" %U
Icon=$ICON
Terminal=false
Categories=Education;
StartupWMClass=Basecamp
EOF
chmod +x "$APPS/basecamp.desktop"

echo "Basecamp Lite is in your app menu (search for Basecamp). Opening it now…"
nohup "$BIN" >/dev/null 2>&1 &

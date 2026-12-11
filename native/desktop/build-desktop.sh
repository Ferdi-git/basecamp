#!/usr/bin/env bash
# Builds the computer apps from ../../docs: TARGET=--win gives out/Basecamp-Setup.exe (installer, unsigned: Windows
# SmartScreen asks once), TARGET=--linux gives out/Basecamp.AppImage and out/Basecamp-linux.tar.gz.
# Run by .github/workflows/desktop.yml on GitHub's Windows and Ubuntu runners.
set -euo pipefail
cd "$(dirname "$0")"
BUILD_NO="${BUILD_NO:-0}"
npm install --no-audit --no-fund
rm -rf www out && cp -r ../../docs www && rm -rf www/sw.js www/404.html www/download
printf '{"build":%s}\n' "$BUILD_NO" > www/native.json
# the app opens newer versions of the page that it downloads from the site (web/update.js): their scripts are not the
# bundled page's, so inside the app scripts are allowed inline (the other rules, where data and pictures may go, stay)
sed -i -E "s/script-src [^;]*;/script-src 'self' 'unsafe-inline';/" www/index.html
grep -q "script-src 'self' 'unsafe-inline';" www/index.html
cp ../assets/icon-only.png icon.png
npm pkg set version="1.${BUILD_NO}.0"
npx electron-builder ${TARGET:---win} --publish never
ls -la out
# Linux without FUSE or admin rights (the 42 computers): our own Basecamp-linux.tar.gz = a Basecamp/ folder with the
# app, basecamp.sh (starts it) and install.sh (adds Basecamp to the app menu of this user only).
if [ "${TARGET:-}" = "--linux" ]; then
  rm -rf out/pack out/Basecamp-linux.tar.gz && mkdir -p out/pack
  cp -r out/linux-unpacked out/pack/Basecamp
  cp icon.png out/pack/Basecamp/basecamp.png
  cat > out/pack/Basecamp/basecamp.sh <<'SH'
#!/usr/bin/env bash
# Starts Basecamp from this folder. No FUSE, no admin rights needed.
DIR="$(cd "$(dirname "$0")" && pwd)"
exec "$DIR/basecamp" --no-sandbox "$@"
SH
  cat > out/pack/Basecamp/install.sh <<'SH'
#!/usr/bin/env bash
# Adds Basecamp to your app menu (only for you, no admin rights). Run it again if you move this folder.
DIR="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$HOME/.local/share/applications"
cat > "$HOME/.local/share/applications/basecamp.desktop" <<DESK
[Desktop Entry]
Type=Application
Name=Basecamp
Comment=Climb one mountain with every skill you learn
Exec="$DIR/basecamp.sh" %U
Icon=$DIR/basecamp.png
Terminal=false
Categories=Education;
DESK
chmod +x "$HOME/.local/share/applications/basecamp.desktop"
echo "Basecamp is in your app menu. You can also run: $DIR/basecamp.sh"
SH
  chmod +x out/pack/Basecamp/basecamp.sh out/pack/Basecamp/install.sh out/pack/Basecamp/basecamp
  tar -C out/pack -czf out/Basecamp-linux.tar.gz Basecamp
  rm -rf out/pack
  ls -la out/Basecamp-linux.tar.gz
fi

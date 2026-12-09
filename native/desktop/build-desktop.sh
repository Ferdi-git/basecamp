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
cp ../assets/icon-only.png icon.png
npm pkg set version="1.${BUILD_NO}.0"
npx electron-builder ${TARGET:---win} --publish never
ls -la out

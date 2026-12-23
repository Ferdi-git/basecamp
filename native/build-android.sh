#!/usr/bin/env bash
# Builds the Android app (native/out/basecamp.apk) from the web app in ../docs.
# Run by .github/workflows/android.yml (needs Node 22, JDK 21 and the Android SDK, all on GitHub's runners).
# Signing: secrets ANDROID_KEYSTORE_B64 (base64 of a .jks) and ANDROID_KEYSTORE_PASSWORD (store and key password,
# key alias "basecamp"). Without them the build is signed with a throwaway key: it installs, but the next build
# can't update it in place (uninstall first; your data lives in your account, so nothing is lost).
set -euo pipefail
cd "$(dirname "$0")"
BUILD_NO="${BUILD_NO:-0}"
npm install --no-audit --no-fund
rm -rf www android out && mkdir -p out
cp -r ../docs www && rm -rf www/sw.js www/404.html www/download
# the 2400 px photos are only for computer screens
rm -f www/photos/*-xl.jpg
printf '{"build":%s}\n' "$BUILD_NO" > www/native.json
# Capacitor adds its own inline bridge script to the page, which the web page's script hashes would block, and the app
# opens newer versions of the page that it downloads from the site (web/update.js): inside the app, scripts are allowed inline (the other rules, where data and pictures may go, stay)
sed -i -E "s/script-src [^;]*;/script-src 'self' 'unsafe-inline';/" www/index.html
grep -q "script-src 'self' 'unsafe-inline';" www/index.html
npx cap add android
# widgets, shortcuts, share, reminder, zone icons, lock screen (android-parts/)
node android-parts/apply.js
# no Android backup of the app's storage: it holds your sign-in
sed -i 's/android:allowBackup="true"/android:allowBackup="false"/' android/app/src/main/AndroidManifest.xml
npx capacitor-assets generate --android --assetPath assets --iconBackgroundColor '#1e1425' --iconBackgroundColorDark '#1e1425' --splashBackgroundColor '#1e1425' --splashBackgroundColorDark '#1e1425'
# version: one build number per GitHub run, so each build updates the one before
sed -i -E "s/versionCode [0-9]+/versionCode $((BUILD_NO + 1))/; s/versionName \"[^\"]*\"/versionName \"1.${BUILD_NO}\"/" android/app/build.gradle
npx cap sync android
if [ "${SKIP_GRADLE:-}" = 1 ]; then echo "skipping gradle"; exit 0; fi
(cd android && chmod +x gradlew && ./gradlew --no-daemon -q assembleRelease)
BT=$(ls -d "${ANDROID_HOME:-$ANDROID_SDK_ROOT}"/build-tools/* | sort -V | tail -1)
"$BT/zipalign" -f -p 4 android/app/build/outputs/apk/release/app-release-unsigned.apk out/aligned.apk
if [ -n "${KS_B64:-}" ]; then
  echo "$KS_B64" | base64 -d > out/key.jks
  PASS="$KS_PASS"
else
  echo "::warning::No signing key in the repository secrets: signed with a throwaway key."
  PASS=throwaway
  keytool -genkeypair -keystore out/key.jks -alias basecamp -keyalg RSA -keysize 2048 -validity 10000 -storepass "$PASS" -keypass "$PASS" -dname "CN=Basecamp"
fi
"$BT/apksigner" sign --ks out/key.jks --ks-key-alias basecamp --ks-pass "pass:$PASS" --key-pass "pass:$PASS" --out out/basecamp.apk out/aligned.apk
rm -f out/key.jks out/aligned.apk
"$BT/apksigner" verify out/basecamp.apk
ls -la out

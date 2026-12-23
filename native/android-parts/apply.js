/* Puts the native parts (widgets, shortcuts, share, reminder, icon, lock screen) into the project Capacitor just made.
   Run by ../build-android.sh from native/, after "npx cap add android". */
const fs = require('fs'), path = require('path');
const MAIN = path.join(process.cwd(), 'android/app/src/main'), PKG = path.join(MAIN, 'java/io/github/ferdigit/basecamp');
fs.cpSync(path.join(__dirname, 'java'), PKG, { recursive: true });
fs.cpSync(path.join(__dirname, 'res'), path.join(MAIN, 'res'), { recursive: true });
fs.rmSync(path.join(PKG, 'MainActivity.java'));
/* the widget's photos are the app's own zone photos */
fs.mkdirSync(path.join(MAIN, 'res/drawable-nodpi'), { recursive: true });
['forest', 'cliffs', 'glacier', 'storm', 'summit'].forEach((z, i) => fs.copyFileSync(path.join(process.cwd(), 'www/photos', z + '.jpg'), path.join(MAIN, 'res/drawable-nodpi', `zone_${i}.jpg`)));

const file = path.join(MAIN, 'AndroidManifest.xml');
let x = fs.readFileSync(file, 'utf8');
const swap = (a, b) => {
  if (!x.includes(a)) throw new Error('AndroidManifest.xml changed, not found: ' + a);
  x = x.replace(a, () => b);
};
const launcher = '<intent-filter>\n                <action android:name="android.intent.action.MAIN" />\n                <category android:name="android.intent.category.LAUNCHER" />\n            </intent-filter>';
swap('android:name=".MainActivity"', 'android:name=".AppActivity"');
swap(launcher, '<intent-filter android:label="@string/s_photo">\n                <action android:name="android.intent.action.SEND" />\n                <category android:name="android.intent.category.DEFAULT" />\n                <data android:mimeType="image/*" />\n            </intent-filter>');
/* the launcher's entries: ".MainActivity" keeps the name older versions had, one more per zone, off until chosen */
const alias = (name, icon, on) =>
  `<activity-alias android:name="${name}" android:targetActivity=".AppActivity" android:exported="true" android:enabled="${on}" android:label="@string/app_name" android:icon="${icon}" android:roundIcon="${icon}">\n            ${launcher}\n            <meta-data android:name="android.app.shortcuts" android:resource="@xml/shortcuts" />\n        </activity-alias>`;
const widget = (cls, label, xml) =>
  `<receiver android:name="${cls}" android:exported="false" android:label="@string/${label}">\n            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>\n            <meta-data android:name="android.appwidget.provider" android:resource="@xml/${xml}" />\n        </receiver>`;
swap('</application>', [
  alias('.MainActivity', '@mipmap/ic_launcher', true),
  ...[1, 2, 3, 4].map(i => alias('.Zone' + i, '@mipmap/ic_zone_' + i, false)),
  widget('.ClimbWidget', 'w_climb', 'widget_climb'),
  widget('.PlusWidget', 'w_plus', 'widget_plus'),
  '<receiver android:name=".Reminder" android:exported="false">\n            <intent-filter><action android:name="android.intent.action.BOOT_COMPLETED" /><action android:name="android.intent.action.MY_PACKAGE_REPLACED" /></intent-filter>\n        </receiver>',
].map(s => '    ' + s).join('\n        ') + '\n    </application>');
swap('</manifest>', ['VIBRATE', 'POST_NOTIFICATIONS', 'RECEIVE_BOOT_COMPLETED'].map(p => `    <uses-permission android:name="android.permission.${p}" />\n`).join('') + '</manifest>');
fs.writeFileSync(file, x);
console.log('native parts added');

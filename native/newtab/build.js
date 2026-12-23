/* node native/newtab/build.js: makes dist/newtab/, the folder to load in Chrome (Extensions, Developer mode, Load unpacked). */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'), OUT = path.join(ROOT, 'dist/newtab'), WEB = path.join(ROOT, 'src/web');
fs.mkdirSync(path.join(OUT, 'photos'), { recursive: true });
for (const f of ['manifest.json', 'read.js', 'tab.html', 'tab.css', 'tab.js']) fs.copyFileSync(path.join(__dirname, f), path.join(OUT, f));
fs.copyFileSync(path.join(WEB, 'icons/icon-192.png'), path.join(OUT, 'icon.png'));
for (const z of ['forest', 'cliffs', 'glacier', 'storm', 'summit']) {
  const xl = path.join(WEB, 'photos', z + '-xl.jpg');
  fs.copyFileSync(fs.existsSync(xl) ? xl : path.join(WEB, 'photos', z + '.jpg'), path.join(OUT, 'photos', z + '.jpg'));
}
console.log('built ' + path.relative(process.cwd(), OUT));

const { chromium } = require('/opt/node22/lib/node_modules/playwright');
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await (await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})).newPage();
await p.addInitScript(`window.__BC_SEED={"data/users/u_test/settings":{"seen":1}};window.__BC_TEST=1`);await p.addInitScript({path:require('path').join(__dirname,'..')+'/test/stub.js'});
await p.goto('file://'+require('path').join(__dirname,'..')+'/dist/index.html');await p.waitForTimeout(1000);
await p.click('#ctl [data-v=whole]');await p.waitForTimeout(800);
await p.screenshot({path:require('path').join(__dirname,'..')+'/test/shots/m/'+(process.argv[2]||'x')+'-phone-whole.png'});
await b.close()})();

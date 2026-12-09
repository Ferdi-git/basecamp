// usage: node snap_mtn.js <prefix>  -> whole + base close-ups in 3 windows
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const pre=process.argv[2]||'before',D=require('path').join(__dirname,'..')+'/test/shots/m/';
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
await p.addInitScript(`window.__BC_SEED={"data/users/u_test/settings":{"seen":1}};window.__BC_TEST=1`);await p.addInitScript({path:require('path').join(__dirname,'..')+'/test/stub.js'});
await p.goto('file://'+require('path').join(__dirname,'..')+'/dist/index.html');await p.waitForTimeout(1000);
await p.click('#card [data-a=min]').catch(()=>{});await p.waitForTimeout(200);
for(const sk of (process.argv[3]||'all,unity,tama').split(',')){
  if(sk!=='all'){await p.click(`.sk[data-s="${sk}"]`);await p.waitForTimeout(300);await p.click('#card [data-a=min]').catch(()=>{});}
  else{await p.click('.sk[data-s=all]').catch(()=>{});}
  await p.click('#ctl [data-v=whole]');await p.waitForTimeout(800);
  await p.locator('#stage').screenshot({path:D+pre+'-'+sk+'-whole.png'});
  // base close-up: zoom at the left foot of the mountain
  await p.evaluate(()=>{const bc=window.__bc,g=bc.SC.g;bc.cam.c=[g.lx(0.03)+40,g.bY-25];bc.cam.k=3.2;bc.cam.mode=null;});
  await p.evaluate(()=>window.__bc.goTo&&0);await p.mouse.move(700,500);await p.mouse.wheel(0,-1);await p.waitForTimeout(900);
  await p.locator('#stage').screenshot({path:D+pre+'-'+sk+'-base.png'});
}
await b.close()})();

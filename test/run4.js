const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const URL='file://'+require('path').join(__dirname,'..')+'/dist/index.html';
(async()=>{
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu']});
  const errs=[];const ctx=await b.newContext({viewport:{width:1440,height:900}});const p=await ctx.newPage();
  p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript('window.__BC_TEST=1;window.__BC_SEED={"data/users/u_test/settings":{"seen":1}}');await p.addInitScript({path:require('path').join(__dirname,'..')+'/test/stub.js'});
  await p.goto(URL);await p.waitForTimeout(900);
  for(const [sk,z] of [['unity',1],['unity',2],['blender',3],['tama',4]]){
    await p.click(`.sk[data-s=${sk}]`);await p.waitForTimeout(200);
    await p.selectOption('#atm',String(z));await p.waitForTimeout(900);
    await p.click('#card [data-a=min]');await p.waitForTimeout(700);
    await p.screenshot({path:`shots/z${z}-${sk}.png`});
    await p.click('#card [data-a=max]');
  }
  console.log('ERRORS:',errs.join('\n')||'none');await b.close();
})();

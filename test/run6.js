const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const URL='file://'+require('path').join(__dirname,'..')+'/dist/index.html';
const now=Date.now(),iso=new Date(now-2*3600e3).toISOString(),day=iso.slice(0,10);
async function page(b,vp,init,errs){const ctx=await b.newContext({viewport:vp,deviceScaleFactor:1});const p=await ctx.newPage();
  p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+': '+m.text())});p.on('pageerror',e=>errs.push('PAGEERROR '+e.message));
  await p.addInitScript(init||'');await p.addInitScript('window.__BC_TEST=1');await p.addInitScript({path:require('path').join(__dirname,'..')+'/test/stub.js'});await p.goto(URL);await p.waitForTimeout(1200);return p}
const seed=(o)=>`window.__BC_SEED=${JSON.stringify(o)};`;
const U='data/users/u_test/';
(async()=>{
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu']});
  const errs=[];
  const p=await page(b,{width:1440,height:900},seed({[U+'settings']:{seen:1},[U+'in-unity-'+day]:{s:'unity',k:'session',n:'Implemented the jump',t:iso},[U+'in-Tamagotchi-'+day]:{s:'Tamagotchi',n:'Encoder interrupts'},[U+'in-bad-'+day]:{s:'piano'}}),errs);
  await p.waitForTimeout(800);
  console.log('H alt:',await p.textContent('.alt'),'| toast:',await p.textContent('#toasts'));
  const st=()=>p.evaluate(()=>{const P=window.__bc.P();return {inb:Object.keys(P.inb||{}),ses:P.ses,log:P.log.map(e=>e.s+':'+e.k+':'+(e.via?'via':'')+':'+(e.n||'')),docs:[...window.__docs.keys()].map(k=>k.split('/').pop()),last:P.last}});
  console.log('H state:',JSON.stringify(await st()));
  await p.click('.sk[data-s=all]').catch(()=>{});await p.waitForTimeout(300);
  console.log('H overview log:',await p.evaluate(()=>[...document.querySelectorAll('.loglist li')].map(x=>x.textContent).join(' | ')));
  // the Unity chat writes again the same day: no second session
  await p.evaluate(([k,v])=>window.__ext(k,v),[U+'in-unity-'+day,{s:'unity',k:'session',n:'Again',t:new Date().toISOString()}]);
  await p.waitForTimeout(1500);
  const s2=await st();console.log('H after rewrite: ses',JSON.stringify(s2.ses),'docs',JSON.stringify(s2.docs),'| alt',await p.textContent('.alt'));
  // a new day's update from another chat
  await p.evaluate(([k,v])=>window.__ext(k,v),[U+'in-blender-next',{s:'blender',k:'session',n:'Alchemist shop lighting'}]);
  await p.waitForTimeout(1500);
  const s3=await st();console.log('H blender: ses',JSON.stringify(s3.ses),'docs',JSON.stringify(s3.docs),'| toast:',await p.textContent('#toasts'));
  // pasted line in a guide's box
  await p.click('.sk[data-s=unity]');await p.waitForTimeout(300);
  await p.fill('#q','Basecamp: tama session: fixed the long press');await p.press('#q','Enter');await p.waitForTimeout(700);
  const s4=await st();console.log('H paste: ses',JSON.stringify(s4.ses),'| chat msgs:',await p.evaluate(()=>document.querySelectorAll('#log .msg').length),'| calls:',await p.evaluate(()=>window.__calls.length));
  // settings: sync instructions
  await p.click('#gear');await p.waitForTimeout(300);await p.click('[data-tab=guides]');await p.waitForTimeout(300);
  await p.click('details.sync summary >> nth=1');await p.waitForTimeout(200);
  console.log('H sync text:\n'+await p.inputValue('#sync-unity'));
  await p.locator('details.sync >> nth=1').screenshot({path:require('path').join(__dirname,'..')+'/test/shots/h1-sync.png'});
  console.log('ERRORS:',errs.length?errs.join('\n'):'none');
  await b.close();
})().catch(e=>{console.error('ERR',e);process.exit(1)});

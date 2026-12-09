const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const URL='file://'+require('path').join(__dirname,'..','dist','index.html');
const DAY=86400000,now=Date.now();
async function page(b,vp,init,errs){const ctx=await b.newContext({viewport:vp,deviceScaleFactor:1,hasTouch:vp.width<600,isMobile:vp.width<600});const p=await ctx.newPage();
  p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+': '+m.text())});p.on('pageerror',e=>errs.push('PAGEERROR '+e.message));
  await p.addInitScript(init||'');await p.addInitScript('window.__BC_TEST=1');await p.addInitScript({path:require('path').join(__dirname,'..')+'/test/stub.js'});await p.goto(URL);await p.waitForTimeout(900);return p}
const seed=(o)=>`window.__BC_SEED=${JSON.stringify(o)};`;
(async()=>{
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu']});
  const errs=[];
  // A: seen intro, desktop overview + whole mountain
  let p=await page(b,{width:1440,height:900},seed({'data/users/u_test/settings':{seen:1}}),errs);
  console.log('A modal hidden:',await p.isHidden('#modal'));
  await p.screenshot({path:'shots/a1-overview.png'});
  await p.click('#ctl [data-v=whole]');await p.waitForTimeout(800);await p.screenshot({path:'shots/a2-whole.png'});
  await p.click('.sk[data-s=unity]');await p.waitForTimeout(400);
  await p.click('#card [data-a=ask], #card [data-a=break]');await p.waitForTimeout(900);
  console.log('A unity steps:',(await p.$$eval('#card .steps li',l=>l.map(x=>x.textContent.trim()))).join(' | '));
  await p.screenshot({path:'shots/a3-unity.png'});
  await p.click('#gear');await p.waitForTimeout(300);await p.screenshot({path:'shots/a4-settings.png'});
  await p.click('[data-tab=routes]');await p.waitForTimeout(300);await p.screenshot({path:'shots/a5-routes.png'});
  await p.click('[data-tab=guides]');await p.waitForTimeout(300);await p.screenshot({path:'shots/a6-guides.png'});
  await p.click('[data-tab=data]');await p.waitForTimeout(300);await p.click('[data-backup]');await p.waitForTimeout(200);await p.screenshot({path:'shots/a7-data.png'});
  await p.keyboard.press('Escape');
  // B: obstacle scenario
  // every camp done before Basecamp (seed 2), then 42 camps cleared for real; Blender idle for 20 days
  const L=require('./lib/data.js'),ctx={D:L.DEFAULT_SKILLS,SZ:L.SIZE_M,MB:L.MS_BONUS};
  const done={};let a=0;for(const s of ctx.D)for(const c of s.camps)if(c.d0){a+=ctx.SZ[c.z]+(c.ms?ctx.MB:0);done[s.id+'~'+c.id]={t:0,a}}
  done['42~gnl']={t:now-15*DAY,a:a+=50};done['42~printf']={t:now-12*DAY,a:a+=50};done['42~pushswap']={t:now-3*DAY,a:a+=175};
  p=await page(b,{width:1440,height:900},seed({'data/users/u_test/settings':{seen:1},'data/users/u_test/progress':{v:1,seed:4,created:now-20*DAY,done,ever:Object.fromEntries(Object.keys(done).map(k=>[k,1])),ses:{},last:{'42':now-DAY},passed:{'42~pushswap':now-3*DAY},block:null,log:[]}}),errs);
  console.log('B obstacles:',JSON.stringify(await p.evaluate(()=>window.__bc.OBS().map(o=>o.key+'@'+o.h))));
  await p.click('.sk[data-s="42"]');await p.waitForTimeout(300);
  console.log('B open 42:',await p.textContent('#card h3'),'| route lock tags:',await p.$$eval('#route .chk[data-lock]',l=>l.length));
  await p.click('#card [data-a=clear]');await p.waitForTimeout(700); // Milestone 1 complete: unlocked, cleared by hand
  console.log('B milestone moment:',(await p.textContent('#moment')).slice(0,140));
  await p.screenshot({path:'shots/b0-milestone.png'});
  await p.click('#moment [data-m=close]');await p.waitForTimeout(300);
  await p.click('#card [data-a=clear]');await p.waitForTimeout(700); // Python modules -> past blender~shoprender: block
  console.log('B alt:',await p.textContent('.alt'),'| moment:',await p.isVisible('#moment'),'|',(await p.textContent('#moment')).slice(0,160));
  await p.screenshot({path:'shots/b1-blocked.png'});
  await p.click('#moment [data-m=open]');await p.waitForTimeout(500);
  await p.click('#log10');await p.waitForTimeout(700);
  console.log('B after blender session alt:',await p.textContent('.alt'),'| moment:',(await p.textContent('#moment')).slice(0,120));
  await p.screenshot({path:'shots/b2-cleared.png'});
  // C: phone
  p=await page(b,{width:390,height:844},seed({'data/users/u_test/settings':{seen:1}}),errs);
  await p.screenshot({path:'shots/c1-phone.png',fullPage:false});
  await p.click('.sk[data-s=blender]');await p.waitForTimeout(500);await p.screenshot({path:'shots/c2-phone-blender.png'});
  await p.screenshot({path:'shots/c3-phone-full.png',fullPage:true});
  await p.click('#fab');await p.waitForTimeout(500);await p.screenshot({path:'shots/c4-phone-guide.png'});
  // D: no db (local), no sample
  p=await page(b,{width:1280,height:800},'window.__noDb=1;window.__noSample=1;',errs);
  await p.waitForTimeout(500);console.log('D chip:',await p.getAttribute('#save','data-s'),'| gate:',await p.isVisible('#gate'));
  await p.click('#modal [data-x]');await p.click('.sk[data-s=tama]');await p.waitForTimeout(400);console.log('D gate text:',await p.textContent('#gate'));
  await p.screenshot({path:'shots/d1-local.png'});
  // E: guide error
  p=await page(b,{width:1440,height:900},seed({'data/users/u_test/settings':{seen:1}})+"window.__sampleError={code:'rate_limited',message:'x'};",errs);
  await p.click('.sk[data-s=blender]');await p.fill('#q','hello');await p.press('#q','Enter');await p.waitForTimeout(800);
  console.log('E err:',await p.textContent('#log .note2'));
  console.log('ERRORS:',errs.length?errs.join('\n'):'none');
  await b.close();
})().catch(e=>{console.error('ERR',e);process.exit(1)});

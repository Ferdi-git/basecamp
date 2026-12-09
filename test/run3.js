const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const URL='file://'+require('path').join(__dirname,'..')+'/dist/index.html';
async function page(b,vp,init,errs){const ctx=await b.newContext({viewport:vp,hasTouch:vp.width<600,isMobile:vp.width<600});const p=await ctx.newPage();
  p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+': '+m.text())});p.on('pageerror',e=>errs.push('PAGEERROR '+e.message));
  await p.addInitScript(init||'');await p.addInitScript('window.__BC_TEST=1');await p.addInitScript({path:require('path').join(__dirname,'..')+'/test/stub.js'});await p.goto(URL);await p.waitForTimeout(900);return p}
const seed=o=>`window.__BC_SEED=${JSON.stringify(o)};`;
(async()=>{
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu']});
  const errs=[];
  let p=await page(b,{width:1440,height:900},seed({'data/users/u_test/settings':{seen:1}}),errs);
  // break into steps on 42 Milestone 2 (no default steps after clearing it? it has defaults): clear Milestone 1 first
  await p.click('.sk[data-s="42"]');await p.click('#card [data-a=clear]');await p.waitForTimeout(400);
  await p.click('#card [data-a=break]');await p.waitForTimeout(100);
  console.log('busy shown:',await p.isVisible('#card .think'));
  await p.waitForTimeout(600);
  console.log('steps:',(await p.$$eval('#card .steps li span:not(.sdel)',l=>l.map(x=>x.textContent))).join(' | '));
  const jc=await p.evaluate(()=>window.__calls.find(c=>c.json));console.log('json prompt tail:',jc.input.slice(-200));
  // tick step 1 + toast log session
  await p.click('#card .stp[data-j="0"]');await p.waitForTimeout(200);console.log('toast:',await p.textContent('#toasts'));
  await p.click('#toasts button');await p.waitForTimeout(500);console.log('alt after step-session:',await p.textContent('.alt'));
  // add step with keyboard
  await p.fill('#card .addstep input','Write the monitoring script');await p.press('#card .addstep input','Enter');await p.waitForTimeout(300);
  console.log('steps n:',await p.$$eval('#card .steps li',l=>l.length),'| focus in add:',await p.evaluate(()=>document.activeElement&&document.activeElement.name));
  // stop streaming
  await p.evaluate(()=>window.__chunkMs=150);await p.fill('#q','Explain pipes please');await p.press('#q','Enter');await p.waitForTimeout(500);
  console.log('stop visible:',await p.isVisible('#stop'));await p.click('#stop');await p.waitForTimeout(300);
  await p.evaluate(()=>window.__chunkMs=15);console.log('last msg meta:',await p.evaluate(()=>{const m=[...document.querySelectorAll('#log .msg')].pop();return m&&m.textContent.slice(-40)}));
  // steps via guide card
  await p.fill('#q','give me steps for push_swap');await p.press('#q','Enter');await p.waitForTimeout(2600);
  await p.click('#log [data-card$=":ok"]');await p.waitForTimeout(400);
  console.log('card after steps accept (focus):',(await p.textContent('#card h3')));
  // route edit: rename camp 5 and save
  await p.click('#gear');await p.click('[data-tab=routes]');await p.click('[data-rsel="42"]');
  await p.fill('.ed[data-ci="4"] .en','push_swap (pair)');await p.click('[data-saveroute]');await p.waitForTimeout(500);
  console.log('roadmap saved:',await p.evaluate(()=>!!window.__docs.get('data/users/u_test/roadmap')),'| renamed in doc:',await p.evaluate(()=>JSON.stringify(window.__docs.get('data/users/u_test/roadmap')).includes('push_swap (pair)')));
  // add skill
  await p.click('[data-addskill]');await p.fill('[data-sf=name]','Piano');await p.fill('.ed[data-ci="0"] .en','Learn scales');await p.click('[data-saveroute]');await p.waitForTimeout(400);
  console.log('sidebar has Piano:',(await p.textContent('#side')).includes('Piano'),'| SUM:',await p.evaluate(()=>window.__bc.SUM()));
  // backup + erase + restore
  await p.click('[data-tab=data]');await p.click('[data-backup]');const bk=await p.inputValue('#bk');
  await p.click('[data-reset]');await p.click('[data-reset]');await p.waitForTimeout(500);
  console.log('after erase docs:',JSON.stringify(await p.evaluate(()=>[...window.__docs.keys()])),'| alt:',await p.textContent('.alt'));
  await p.fill('#rs',bk);await p.click('[data-restore]');await p.click('[data-restore]');await p.waitForTimeout(600);
  console.log('after restore docs:',(await p.evaluate(()=>[...window.__docs.keys()])).length,'| alt:',await p.textContent('.alt'),'| msg:',await p.textContent('.sbody .okmsg, .sbody .errmsg'));
  await p.keyboard.press('Escape');
  // weather toggle
  await p.click('#gear');await p.click('[data-tab=general]');await p.click('[data-fx="0"]');await p.keyboard.press('Escape');
  console.log('fx hidden:',await p.evaluate(()=>getComputedStyle(document.getElementById('fx')).visibility));
  await p.screenshot({path:'shots/e1-after.png'});
  // drag perf
  const t=await p.evaluate(async()=>{const s=document.getElementById('mtn'),r=s.getBoundingClientRect();const x=r.left+200,y=r.top+300;
    const ev=(type,dx)=>s.dispatchEvent(new PointerEvent(type,{clientX:x+dx,clientY:y,pointerId:1,bubbles:true,button:0}));
    ev('pointerdown',0);const t0=performance.now();for(let i=1;i<=60;i++){ev('pointermove',i*4);await new Promise(r=>requestAnimationFrame(r))}ev('pointerup',240);return (performance.now()-t0)/60});
  console.log('avg ms per drag frame:',t.toFixed(1));
  console.log('ERRORS:',errs.length?errs.join('\n'):'none');
  await b.close();
})().catch(e=>{console.error('ERR',e);process.exit(1)});

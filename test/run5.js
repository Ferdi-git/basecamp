const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const URL='file://'+require('path').join(__dirname,'..')+'/dist/index.html';
const DAY=86400000,now=Date.now();
async function page(b,vp,init,errs){const ctx=await b.newContext({viewport:vp,deviceScaleFactor:1});const p=await ctx.newPage();
  p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.type()+': '+m.text())});p.on('pageerror',e=>errs.push('PAGEERROR '+e.message));
  await p.addInitScript(init||'');await p.addInitScript('window.__BC_TEST=1');await p.addInitScript({path:require('path').join(__dirname,'..')+'/test/stub.js'});await p.goto(URL);await p.waitForTimeout(900);return p}
const seed=(o)=>`window.__BC_SEED=${JSON.stringify(o)};`;
(async()=>{
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu']});
  const errs=[];
  // F: a progress doc saved before seed 2 (gnl cleared today) gets the new done-before camps, once
  const done={'42~libft':{t:0,a:150},'42~printf':{t:0,a:200},'42~gnl':{t:now-DAY,a:250}};
  let p=await page(b,{width:1440,height:900},seed({'data/users/u_test/settings':{seen:1},'data/users/u_test/progress':{v:1,created:now-2*DAY,done,ever:{'42~libft':1,'42~printf':1,'42~gnl':now-DAY},ses:{},last:{'42':now-DAY},passed:{},block:null,log:[{t:now-DAY,s:'42',k:'c',c:'gnl',m:50,f:1}]}}),errs);
  console.log('F alt:',await p.textContent('.alt'),'| week:',await p.evaluate(()=>document.querySelector('#stats').textContent.replace(/\s+/g,' ').trim()));
  await p.click('.sk[data-s=tama]');await p.waitForTimeout(400);
  console.log('F tama route:',await p.evaluate(()=>[...document.querySelectorAll('#route .camp')].map(x=>x.querySelector('.n').textContent).join(' | ')));
  console.log('F tama card steps:',(await p.$$eval('#card .steps li',l=>l.map(x=>(x.classList.contains('d')?'[x] ':'[ ] ')+x.querySelector('span').textContent))).join(' | '));
  await p.screenshot({path:'shots/f1-tama.png'});
  await p.click('#route [data-a=pre]');await p.waitForTimeout(300);
  console.log('F unfolded rows:',await p.$$eval('#route .camp',l=>l.length));
  await p.screenshot({path:'shots/f2-tama-unfolded.png',fullPage:true});
  // mark a later camp as done before Basecamp: no log entry, metres count
  await p.click('#route [data-a=ahead]');await p.waitForTimeout(200);
  await p.click('#route [data-open=sound]');await p.waitForTimeout(300);
  await p.screenshot({path:'shots/f3-card-ahead.png'});
  const logN=await p.evaluate(()=>window.__bc.P().log.length);
  await p.click('#card [data-a=before]');await p.waitForTimeout(500);
  const pr=await p.evaluate(()=>{const P=window.__bc.P();return {log:P.log.length,d:P.done['tama~sound'],last:P.last.tama||null,seed:P.seed}});
  console.log('F after before-mark:',await p.textContent('.alt'),JSON.stringify(pr),'| log before:',logN,'| toast:',await p.textContent('#toasts'));
  // the saved doc now carries seed 2 and the seeded camps
  const doc=await p.evaluate(()=>window.__docs.get('data/users/u_test/progress'));
  console.log('F saved seed:',doc&&doc.seed,'| seeded saved:',doc&&Object.keys(doc.done).filter(k=>!doc.done[k].t).length);
  // G: a roadmap saved before seed 2 gets the new camps at the start of each route
  const old=await p.evaluate(()=>0);
  p=await page(b,{width:1280,height:800},seed({'data/users/u_test/settings':{seen:1},'data/users/u_test/roadmap':{skills:[{id:'tama',name:'Tamagotchi',col:'#ff6fae',theme:'dawn',camps:[{id:'menus',n:'Click menus',z:'S'},{id:'mine',n:'My own camp',z:'M'}]}]}}),errs);
  console.log('G tama camps:',await p.evaluate(()=>window.__bc.SK().map(s=>s.id+': '+s.camps.map(c=>c.id).join(',')).join(' / ')),'| alt:',await p.textContent('.alt'));
  console.log('ERRORS:',errs.length?errs.join('\n'):'none');
  await b.close();
})().catch(e=>{console.error('ERR',e);process.exit(1)});

// Showcase: upload a render and add a repo link to a milestone, browse the wall and its lightbox, remove with Undo
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const path=require('path'),ROOT=path.join(__dirname,'..'),SHOT=n=>path.join(ROOT,'test/shots/m/'+n+'.png');
const prog={"created":1796752475788,"done":{"blender~cocoa":{"a":950,"t":0},"blender~dof":{"a":1100,"t":0},"blender~interface":{"a":850,"t":0},"blender~island":{"a":900,"t":0},"blender~renderbasics":{"a":1000,"t":0},"blender~steam":{"a":1050,"t":0}},"ever":{},"last":{"blender":1796772521753},"log":[],"passed":{},"seed":2,"ses":{},"v":1,"wid":"t1"};
const show={by:{"unity~slice":[{k:'link',u:'https://github.com/me/fps-proto',t:'FPS prototype repo',at:1796752475788}],"tama~wokwihome":[{k:'img',id:'0123456789abcdef0123456789abcdef',t:'Old render',at:1796752475788}]}};
const seed=extra=>`window.__BC_SEED=${JSON.stringify({'data/users/u_test/settings':{seen:1},'data/users/u_test/progress':prog,'data/users/u_test/showcase':show})};window.__BC_TEST=1;${extra||''}`;
(async()=>{const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const errs=[];
const open=async(vp,extra)=>{const p=await (await b.newContext({viewport:vp,isMobile:vp.width<500,hasTouch:vp.width<500})).newPage();
  p.on('console',m=>{if((m.type()==='error'||m.type()==='warning')&&!/ERR_FILE_NOT_FOUND|_blob/.test(m.text()+(m.location().url||'')))errs.push(m.text())});p.on('pageerror',e=>errs.push('PAGEERROR '+e.message));
  await p.addInitScript(seed(extra));await p.addInitScript({path:ROOT+'/test/stub.js'});
  await p.goto('file://'+ROOT+'/dist/index.html');await p.waitForTimeout(1200);return p};
const p=await open({width:1440,height:900});
const toastTxt=async()=>p.evaluate(()=>[...document.querySelectorAll('#toasts .toast')].map(t=>t.textContent).pop()||'');
const doc=async()=>p.evaluate(()=>JSON.stringify((window.__bc.Store.get('showcase')||{}).by||{}));
const png=await p.locator('#stage').screenshot();
// the milestone ids: find real ones so the seed above stays valid
const ms=await p.evaluate(()=>window.__bc.SK().map(s=>s.id+':'+s.camps.filter(c=>c.ms).map(c=>c.id).join(',')).join(' | '));
console.log('0 milestones:',ms);
await p.click('.sk[data-s="blender"]');await p.waitForTimeout(400);
await p.click('#route [data-open=shoprender]');await p.waitForTimeout(400);
console.log('1 card showcase:',(await p.textContent('#card .show')).replace(/\s+/g,' '));
const [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('#card [data-a=shup]')]);
await fc.setFiles({name:'alchemist-shop-final.png',mimeType:'image/png',buffer:png});
await p.waitForTimeout(80);console.log('2 while uploading:',(await p.textContent('#card .show')).includes('Uploading'));
await p.waitForTimeout(500);
console.log('3 toast:',await toastTxt(),'| doc:',(await doc()).replace(/"id":"\w+"/,'"id":"<id>"').replace(/"at":\d+/g,'"at":<t>'));
console.log('3b tiles:',await p.locator('#card .shg .shc').count(),'| uploaded:',await p.evaluate(()=>window.__assets.up.length));
await p.click('#card [data-a=shlink]');await p.waitForTimeout(200);
console.log('4 link form focused:',await p.evaluate(()=>document.activeElement&&document.activeElement.name));
await p.fill('#card .shform [name=u]','http://example.com');await p.press('#card .shform [name=u]','Enter');await p.waitForTimeout(200);
console.log('5 http toast:',await toastTxt());
await p.fill('#card .shform [name=u]','https://github.com/me/alchemist-shop');await p.fill('#card .shform [name=t]','Shop scene files');
await p.click('#card .shform .go');await p.waitForTimeout(400);
console.log('6 after link:',(await p.textContent('#card .show')).replace(/\s+/g,' '),'| form gone:',!(await p.$('#card .shform')));
await p.screenshot({path:SHOT('show-card')});
await p.click('#wall');await p.waitForTimeout(500);
console.log('7 wall:',(await p.textContent('#sheet')).replace(/\s+/g,' ').slice(0,400));
console.log('7b broken placeholder:',await p.locator('#sheet .broken').count());
await p.screenshot({path:SHOT('show-wall')});
await p.click('#sheet [data-wview="1"]');await p.waitForTimeout(400);
console.log('8 view:',(await p.textContent('#sheet .shead')).replace(/\s+/g,' '));
await p.screenshot({path:SHOT('show-view')});
await p.keyboard.press('ArrowRight');await p.waitForTimeout(200);
console.log('9 next:',(await p.textContent('#sheet .shead')).replace(/\s+/g,' '));
await p.keyboard.press('Escape');await p.waitForTimeout(200);
console.log('10 esc back to wall:',await p.evaluate(()=>!document.getElementById('modal').hidden&&!!document.querySelector('#sheet .wgrid')));
await p.keyboard.press('Escape');await p.waitForTimeout(200);
console.log('11 esc closes:',await p.evaluate(()=>document.getElementById('modal').hidden));
// card thumbnail opens the lightbox at that piece
await p.click('#card .sht');await p.waitForTimeout(400);
console.log('12 thumb opens:',(await p.textContent('#sheet .shead')).replace(/\s+/g,' '));
await p.click('#sheet [data-wopen]');await p.waitForTimeout(400);
console.log('13 open camp:',await p.evaluate(()=>document.getElementById('modal').hidden),(await p.textContent('#card h3')));
// remove with Undo, then remove for good
await p.click('#card .shg .shc:first-child [data-a=shdel]');await p.waitForTimeout(300);
console.log('14 removed:',await p.locator('#card .shg .shc').count(),'| toast:',await toastTxt());
await p.click('#toasts .toast button');await p.waitForTimeout(300);
console.log('15 undo:',await p.locator('#card .shg .shc').count(),'| first is img:',!!(await p.$('#card .shg .shc:first-child img')));
await p.click('#card .shg .shc:first-child [data-a=shdel]');await p.waitForTimeout(8600);
console.log('16 deleted assets:',await p.evaluate(()=>window.__assets.del.length),'| doc:',(await doc()).includes('blender~shoprender')?'still has shoprender':'no shoprender',(await doc()).includes('alchemist-shop')?'link kept':'link lost');
// upload errors
await p.evaluate(()=>window.__assetErr='unsupported_type');
const [fc2]=await Promise.all([p.waitForEvent('filechooser'),p.click('#card [data-a=shup]')]);
await fc2.setFiles({name:'x.png',mimeType:'image/png',buffer:png});await p.waitForTimeout(500);
console.log('17 error toast:',await toastTxt());
await p.evaluate(()=>window.__assetErr='');
const [fc3]=await Promise.all([p.waitForEvent('filechooser'),p.click('#card [data-a=shup]')]);
await fc3.setFiles({name:'clip.mov',mimeType:'video/quicktime',buffer:png});await p.waitForTimeout(300);
console.log('18 mov toast:',await toastTxt());
// a camp that is not a milestone has no showcase
await p.click('#route [data-open=modular]').catch(()=>{});await p.waitForTimeout(300);
console.log('19 non-milestone card has showcase:',!!(await p.$('#card .show')));
// a view that cannot upload: links only
const q=await open({width:1440,height:900},'window.__noAssets=1;');
await q.click('.sk[data-s="blender"]');await q.waitForTimeout(400);await q.click('#route [data-open=shoprender]');await q.waitForTimeout(400);
console.log('20 no assets buttons:',await q.evaluate(()=>[...document.querySelectorAll('#card .shadd button')].map(b=>b.textContent).join(',')));
// phone
const ph=await open({width:390,height:844});
await ph.click('#wall');await ph.waitForTimeout(500);await ph.screenshot({path:SHOT('show-wall-phone')});
console.log('21 phone wall:',(await ph.textContent('#sheet .shead')).replace(/\s+/g,' '));
await ph.keyboard.press('Escape');await ph.click('.sk[data-s="unity"]').catch(()=>{});await ph.waitForTimeout(300);
console.log('ERRORS:',errs.length?errs.join('\n'):'none');await b.close()})();

const { chromium } = require('/opt/node22/lib/node_modules/playwright');
const fs=require('fs'),http=require('http'),path=require('path');
const CFG=JSON.parse(fs.readFileSync('/root/work/app/src/web/config.json','utf8'));const SB=new URL(CFG.url).origin;
const now=Date.now();
const prog={v:1,seed:6,created:now-9e8,done:{},ever:{},ses:{},last:{},passed:{},log:[]};
const rm=JSON.parse(fs.readFileSync('/root/mig/roadmap.min.json','utf8'));
let a=0;for(const s of rm.skills)for(const c of s.camps.slice(0,{ '42':2,unity:10,blender:8,tama:10}[s.id])){a+=({S:50,M:150,L:300})[c.z];prog.done[s.id+'~'+c.id]={a,t:0};prog.ever[s.id+'~'+c.id]=1;}
const db={roadmap:rm,settings:{seen:1},progress:prog};
const sk=(n,c,p,t,i)=>({n,c,p,i:i||'',t,a:Math.round(p*t/100)});
const friends=[
 {id:'f1',name:'Luka',status:'accepted',dir:'out',summary:{alt:4200,sum:12950,last:now-3600e3,skills:[sk('Blender','#f5a524',62,4500,'orbit'),sk('Guitar','#4fc96b',20,3000)]}},
 {id:'f2',name:'Sarah',status:'accepted',dir:'in',summary:{alt:900,sum:6000,last:now-86400e3*2,skills:[sk('42','#13b8b8',18,3500,'42'),sk('Python','#3fa7ff',40,2500)]}},
 {id:'f3',name:'Tom',status:'accepted',dir:'out',summary:{alt:2600,sum:9000,last:now-86400e3*5,skills:[sk('Unity','#7d86ff',45,5000,'cube'),sk('Blender','#ff7a45',15,4000)]}},
 {id:'f4',name:'Inès',status:'pending',dir:'in',summary:null}];
const FILES={};const srv=http.createServer((q,s)=>{let f=path.join(DIST,new URL(q.url,'http://x').pathname);if(f.endsWith('/'))f+='index.html';if(!fs.existsSync(f)){s.writeHead(404);return s.end();}s.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html':'text/plain'});fs.createReadStream(f).pipe(s);});
const DIST='/tmp/otabundle';
const SITE_V='bbbbbb1234';
(async()=>{
 require('child_process').execSync('rm -rf /tmp/otabundle && cp -r /root/work/app/dist/web /tmp/otabundle');
 let A=fs.readFileSync(DIST+'/index.html','utf8');
 const vA=/name="bc-ver" content="([0-9a-f]+)"/.exec(A)[1];
 // the site version: same page, another version and a marker
 const B=A.split(vA).join(SITE_V).replace('</body>','<div id="otamark"></div></body>');
 // the app bundle: scripts allowed inline (as build-android.sh / build-desktop.sh do)
 A=A.replace(/script-src [^;]*;/,"script-src 'self' 'unsafe-inline';");fs.writeFileSync(DIST+'/index.html',A);
 const srv2=http.createServer((q,s)=>{let f=path.join(DIST,new URL(q.url,'http://x').pathname);if(f.endsWith('/'))f+='index.html';if(!fs.existsSync(f)){s.writeHead(404);return s.end();}s.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html':'text/plain'});fs.createReadStream(f).pipe(s);});
 await new Promise(o=>srv2.listen(0,o));const URL0=`http://localhost:${srv2.address().port}/`;
 const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const errs=[];
 const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
 await ctx.route(SB+'/**',r=>{const u=new URL(r.request().url());if(u.pathname==='/rest/v1/docs')return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(u.searchParams.get('select')==='name,updated_at'?[]:[])});return r.fulfill({status:200,contentType:'application/json',body:'[]'});});
 await ctx.route('https://ferdi-git.github.io/**',r=>{const u=new URL(r.request().url());const H={'access-control-allow-origin':'*'};if(u.pathname.endsWith('version.json'))return r.fulfill({status:200,headers:H,contentType:'application/json',body:JSON.stringify({v:SITE_V})});if(u.pathname.endsWith('index.html'))return r.fulfill({status:200,headers:H,contentType:'text/html',body:B});return r.fulfill({status:404,body:''});});
 await ctx.route('https://api.github.com/**',r=>r.fulfill({status:200,contentType:'application/json',body:'[]'}));
 await ctx.route(/fonts\./,r=>r.fulfill({status:200,body:''}));
 await ctx.addInitScript(`localStorage.setItem('basecamp:auth',JSON.stringify({at:'h.x.y',rt:'r',exp:Date.now()+3e6,uid:'me',email:'me@x.dev'}));window.basecampDesktop={platform:'linux'}`);
 const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/404|Failed to load/.test(m.text()))errs.push(m.text())});
 await pg.goto(URL0);await pg.waitForTimeout(7500);
 const s1=await pg.evaluate(()=>({ver:window.BC_VER,base:window.BC_BASE,saved:!!localStorage.getItem('basecamp:ota'),toast:[...document.querySelectorAll('.toast,.toasts *')].map(e=>e.textContent).join('|').slice(0,200)}));
 console.log('before',vA,JSON.stringify(s1));
 await pg.reload({waitUntil:'domcontentloaded'});await pg.waitForTimeout(4000);
 const s2=await pg.evaluate(()=>({ver:window.BC_VER,base:window.BC_BASE,mark:!!document.getElementById('otamark'),ff:document.body.classList.contains('ff'),ffui:document.querySelectorAll('#ffui').length,app:document.querySelectorAll('#app').length,plain:document.querySelectorAll('plaintext').length}));
 console.log('after',JSON.stringify(s2));
 await pg.screenshot({path:'/tmp/ota-after.png'});
 console.log('errors',errs.join('\n')||'none');await b.close();srv2.close();
})();

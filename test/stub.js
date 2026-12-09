// Fake Claude runtime for tests: db (in-memory, live snapshots), user, sample (streams + tools).
(()=>{
const docs=new Map(); // path -> data
const subs=[]; // {prefix, next}
const freeze=o=>JSON.parse(JSON.stringify(o));
const snapFor=(prefix,fromCache)=>{const ds=[...docs.entries()].filter(([p])=>p.startsWith(prefix+'/')&&p.slice(prefix.length+1).indexOf('/')<0).map(([p,d])=>({id:p.slice(prefix.length+1),exists:true,data:()=>Object.freeze(freeze(d)),metadata:{fromCache,hasPendingWrites:false}}));return {docs:ds,size:ds.length,empty:!ds.length,docChanges:()=>[],metadata:{fromCache,hasPendingWrites:false}}};
const notify=()=>{for(const s of subs)setTimeout(()=>s.next(snapFor(s.prefix,false)),20)};
const pre=window.__BC_SEED||{};for(const [k,v] of Object.entries(pre))docs.set(k,v);
window.__docs=docs;window.__writes=[];window.__ext=(k,v)=>{docs.set(k,v);setTimeout(()=>notify(),0)};
const db={collection(path){return {path,doc(id){const p=path+'/'+id;return {id,path:p,
  async get(){const d=docs.get(p);return {id,exists:!!d,data:()=>d&&freeze(d),metadata:{fromCache:false,hasPendingWrites:false}}},
  async set(data){await new Promise(r=>setTimeout(r,window.__slowWrite||30));if(window.__failWrite){throw {code:window.__failWrite,message:'fake'}}docs.set(p,freeze(data));window.__writes.push(['set',id]);notify()},
  async update(data){docs.set(p,Object.assign(docs.get(p)||{},freeze(data)));notify()},
  async delete(){await new Promise(r=>setTimeout(r,20));docs.delete(p);window.__writes.push(['delete',id]);notify()}}},
  onSnapshot(next,err){const s={prefix:path,next};subs.push(s);setTimeout(()=>next(snapFor(path,true)),40);setTimeout(()=>next(snapFor(path,false)),window.__loadDelay||200);return ()=>{const i=subs.indexOf(s);if(i>=0)subs.splice(i,1)}}}}};
const user={id:async()=>'u_test',me:async()=>({id:'u_test'})};
window.__calls=[];
const sample=async(input,opts={})=>{window.__calls.push({input,opts:{...opts,tools:opts.tools&&opts.tools.map(t=>t.name)}});
  const sig=opts.signal;const wait=ms=>new Promise((r,j)=>{const t=setTimeout(r,ms);sig&&sig.addEventListener('abort',()=>{clearTimeout(t);j({code:'cancelled',message:'x',text:acc||undefined})})});
  let acc='';
  if(window.__sampleError){await wait(100);throw window.__sampleError}
  await wait(300);
  const last=input[input.length-1].content;
  if(opts.tools&&/worked/i.test(last)){const t=opts.tools.find(t=>t.name==='propose_session');await t.execute({summary:'Fixed the buffer growth'},{signal:sig});}
  if(opts.tools&&/steps/i.test(last)){const t=opts.tools.find(t=>t.name==='propose_steps');await t.execute({camp_id:'callme',steps:['Read the v1.2 subject','Write the 3-number sort','Add the radix strategy']},{signal:sig});}
  const full="Nice work. Here's what I'd do next:\n\n1. **Raise** `BUFFER_SIZE` to 1024\n2. Re-run the mouli\n\n```c\n#define BUFFER_SIZE 1024\n```\nSee https://example.com/docs for more.";
  for(let i=0;i<full.length;i+=12){acc=full.slice(0,i+12);opts.onText&&opts.onText({text:acc,delta:full.slice(i,i+12)});await wait(window.__chunkMs||15)}
  return {text:full,truncated:false,modelTierApplied:'default'}};
sample.json=async(input,opts={})=>{window.__calls.push({json:true,input});await new Promise(r=>setTimeout(r,200));return ['Write the core loop in three sentences','List what is out of scope','Pick a target playtime'];};
sample.limits=async()=>({maxPromptBytes:262144,tools:{maxCount:8}});
window.__assets={up:[],del:[]};
const hex=()=>[...Array(32)].map(()=>'0123456789abcdef'[Math.floor(Math.random()*16)]).join('');
const assets={async upload(blob){await new Promise(r=>setTimeout(r,window.__upMs||150));if(window.__assetErr){const c=window.__assetErr;throw {code:c,message:'fake '+c}}
  const id=hex();window.__assets.up.push({id,type:blob.type,size:blob.size});return {id,url:URL.createObjectURL(blob),sizeBytes:blob.size,contentType:blob.type}},
  async list(){return {assets:window.__assets.up.map(a=>({id:a.id,url:'/_blob/'+a.id,contentType:a.type,sizeBytes:a.size,createdAt:''})),usage:{files:window.__assets.up.length,bytes:0,maxFiles:1000,maxBytes:1e9}}},
  async delete(id){window.__assets.del.push(id);return {deleted:true}}};
window.claude={use:async n=>{await new Promise(r=>setTimeout(r,60));return n==='db'?(window.__noDb?null:db):n==='user'?user:n==='sample'?(window.__noSample?null:sample):n==='assets'?(window.__noAssets?null:assets):null}};
})();

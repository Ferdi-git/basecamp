// Fast checks of the climbing rules in Node, without a browser (about a second).
// Loads core/util, data/* and logic/* from the manifest into one scope with a fake Store, then checks the rules.
// usage: node test/unit.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const SRC = path.join(__dirname, '../src/');
const m = JSON.parse(fs.readFileSync(SRC + 'manifest.json', 'utf8'));
const files = m.js.filter(f => /^(core\/util|data\/|logic\/)/.test(f)).concat(['actions/inbox.js']);
const DAY = 86400000;
/* values from the page's scope come from another realm: compare them as plain JSON */
const eq = (a, b, msg) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, msg);

function load(docs) {
  const ctx = { console, Date, Math, JSON, Object, Array, String, Number, Set, Map, RegExp, Error };
  vm.createContext(ctx);
  const store = `const Store={data:${JSON.stringify(docs || {})},ready:true,mode:'cloud',get(n){return this.data[n]},put(n,v){if(v===undefined)delete this.data[n];else this.data[n]=v},names(){return Object.keys(this.data)},busy(){return false}};`;
  const expose = 'this.$t={Store,derive,P,normP,totalOf,shownOf,blockOf,openIdx,gateLeft,dropGates,stageCamps,stageOf,stageNum,act,checkObs,makeStarter,metres,ckey,sk,skillByName,pastedSessions,stepsFor,roadmapSkills,DEFAULT_SKILLS,SIZE_M,MS_BONUS,SESSION_M,SEED,get SK(){return SK},get OBS(){return OBS},get SUM(){return SUM}};';
  vm.runInContext('"use strict";' + store + files.map(f => fs.readFileSync(SRC + f, 'utf8')).join('\n') + '\n' + expose, ctx, { filename: 'logic.js' });
  ctx.$t.derive();
  return ctx.$t;
}
const REAL = JSON.parse(fs.readFileSync(path.join(__dirname, 'snap/real-progress.json'), 'utf8'));
const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const done = (t, p, sid, ids, at) => { for (const c of ids) p.done[t.ckey(sid, c)] = { t: at || Date.now(), a: 0 }; };

test('routes load: 4 skills, every camp has a size, obstacles sit on milestones', () => {
  const t = load();
  eq(t.SK.map(s => s.id), ['42', 'unity', 'blender', 'tama']);
  for (const s of t.SK) for (const c of s.camps) assert.ok(t.SIZE_M[c.z], `${s.id}~${c.id} size`);
  for (const o of t.OBS) assert.ok(t.sk(o.s).camps.find(c => c.id === o.c).ms, o.key + ' is a milestone');
  assert.ok(t.OBS.every((o, i) => !i || o.h > t.OBS[i - 1].h), 'obstacles go up');
});
test('metres: S/M/L and the milestone bonus', () => {
  const t = load();
  assert.equal(t.metres({ z: 'S' }), 50);
  assert.equal(t.metres({ z: 'L', ms: 1 }), 300 + t.MS_BONUS);
});
test('new climber: camps done before Basecamp count, obstacles below are passed', () => {
  const t = load(), p = t.P();
  const pre = t.DEFAULT_SKILLS.flatMap(s => s.camps.filter(c => c.d0).map(c => t.ckey(s.id, c.id)));
  assert.ok(pre.length > 10);
  for (const k of pre) assert.equal(p.done[k].t, 0, k);
  assert.equal(p.log.length, 0);
  for (const o of t.OBS) if (o.h <= t.totalOf(p)) assert.ok(p.passed[o.key], o.key);
  assert.equal(p.seed, t.SEED);
});
test('his saved progress (seed 2) migrates: Libft milestone counts, nothing is lost', () => {
  const t = load({ progress: JSON.parse(JSON.stringify(REAL)) }), p = t.P();
  assert.equal(p.seed, t.SEED);
  assert.ok(p.done['42~gnl'] && p.done['42~libft']);
  assert.ok(p.passed['42~libft']);
  assert.equal(t.totalOf(p), 1695);
});
test('42 stage 1: projects open in any order, Milestone 1 locked until all three are done', () => {
  const t = load(), p = t.P(), s = t.sk('42');
  const idx = id => s.camps.findIndex(c => c.id === id);
  done(t, p, '42', ['gnl']);
  eq(t.openIdx('42', p).map(i => s.camps[i].id), ['printf', 'pushswap']);
  eq(t.gateLeft('42', idx('ms1'), p).map(c => c.id), ['printf', 'pushswap']);
  done(t, p, '42', ['printf', 'pushswap']);
  eq(t.openIdx('42', p).map(i => s.camps[i].id), ['ms1']);
  eq(t.gateLeft('42', idx('ms1'), p), []);
});
test('undoing a stage project locks its milestone again and takes its clear back', () => {
  const t = load(), p = t.P();
  done(t, p, '42', ['gnl', 'printf', 'pushswap', 'ms1']);
  p.log.push({ t: Date.now(), s: '42', k: 'c', c: 'ms1', m: 75 });
  delete p.done['42~printf'];
  eq(t.dropGates(p, '42').map(c => c.id), ['ms1']);
  assert.ok(!p.done['42~ms1']);
  assert.ok(!p.log.some(e => e.c === 'ms1'));
});
test('other skills: the milestone is open with its stage', () => {
  const t = load(), p = t.P(), s = t.sk('blender');
  const open = t.openIdx('blender', p).map(i => s.camps[i]);
  assert.ok(open.length > 1);
  assert.ok(open[open.length - 1].ms, 'last open camp is the stage milestone');
});
test('stages: 42 numbers them by milestone, others count from 1', () => {
  const t = load(), s42 = t.sk('42'), sb = t.sk('blender');
  const ms1 = s42.camps.findIndex(c => c.id === 'ms1');
  assert.equal(t.stageNum(t.stageOf(s42, ms1)), 1);
  assert.equal(t.stageNum(t.stageOf(s42, 0)), 0);
  assert.equal(t.stageOf(sb, sb.camps.length - 1).n > 1, true);
});
test('obstacles: an idle skill blocks, a session in it clears the way', () => {
  const t = load(), p = t.P();
  const o = t.OBS.find(x => x.h > t.totalOf(p));
  p.created = Date.now() - 30 * DAY;
  for (const s of t.SK) p.last[s.id] = Date.now();
  p.last[o.s] = Date.now() - 20 * DAY;
  const other = t.SK.find(s => s.id !== o.s);
  p.ses[other.id] = Math.ceil((o.h - t.totalOf(p) + 1) / t.SESSION_M);
  const ev = t.act(p, other.id, true);
  assert.ok(ev.some(e => e.k === 'blocked' && e.o.key === o.key), 'blocked');
  assert.equal(t.shownOf(p), o.h);
  p.ses[o.s] = (p.ses[o.s] || 0) + 1;
  const ev2 = t.act(p, o.s, true);
  assert.ok(ev2.some(e => e.k === 'cleared'), 'cleared');
  assert.equal(t.blockOf(p), null);
});
test('a saved route from an older seed gets the new pre-Basecamp camps', () => {
  const t = load(), d = t.DEFAULT_SKILLS.find(s => s.id === 'unity');
  const old = { skills: [{ ...d, camps: d.camps.filter(c => !c.d0) }], seed: 1 };
  t.Store.put('roadmap', old);
  const got = t.roadmapSkills()[0].camps.map(c => c.id);
  for (const c of d.camps.filter(c => c.d0)) assert.ok(got.includes(c.id), c.id);
});
test('a pasted session line names a skill by id or name', () => {
  const t = load();
  eq(t.pastedSessions('Basecamp: unity session: camera rig\nhello\nbasecamp: Tamagotchi session - menus'), [
    { s: 'unity', n: 'camera rig' },
    { s: 'tama', n: 'menus' },
  ]);
  assert.equal(t.skillByName('BLENDER').id, 'blender');
  assert.equal(t.skillByName('nope'), null);
});
test('default steps: strings become to-do steps, {t,d} keeps done', () => {
  const t = load();
  for (const s of t.DEFAULT_SKILLS)
    for (const cid of Object.keys(s.steps || {})) {
      const st = t.stepsFor(s.id, cid);
      assert.ok(Array.isArray(st) && st.every(x => typeof x.t === 'string' && (x.d === 0 || x.d === 1)), s.id + '~' + cid);
      assert.ok(s.camps.some(c => c.id === cid), `steps for a camp that exists: ${s.id}~${cid}`);
    }
});

let fail = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log('  ok   ' + name); }
  catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + String(e.message).split('\n').join('\n       ')); }
}
console.log(fail ? `${fail} of ${tests.length} unit tests failed` : `all ${tests.length} unit tests passed`);
process.exit(fail ? 1 : 0);

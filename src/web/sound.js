/* ---------- Sound and touch (web app) ----------
   Made by the browser itself (no audio files): a carabiner click when a camp is cleared, wind when a new zone opens,
   a small bell for a patch; the phone buzzes at the same moments. One switch in Settings > Look (setting snd). */
const SND = { ac: null };
const sndOn = () => (Store.get('settings') || {}).snd !== 'off';
function sndCtx() {
  if (!sndOn() || typeof window.AudioContext !== 'function') return null;
  try {
    if (!SND.ac) SND.ac = new AudioContext();
    if (SND.ac.state === 'suspended') SND.ac.resume().catch(() => {});
    return SND.ac;
  } catch (e) {
    return null;
  }
}
/* one short metal ping */
function sndPing(ac, at, hz, vol, len) {
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(hz, at);
  o.frequency.exponentialRampToValueAtTime(hz * 0.92, at + len);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  o.connect(g).connect(ac.destination);
  o.start(at);
  o.stop(at + len + 0.02);
}
const SOUNDS = {
  click(ac, t) {
    for (const [d, hz, v] of [[0, 2900, 0.1], [0, 4310, 0.05], [0.085, 2150, 0.12], [0.085, 3480, 0.06]]) sndPing(ac, t + d, hz, v, 0.12);
  },
  bell(ac, t) {
    for (const [d, hz, v] of [[0, 1046, 0.07], [0.09, 1568, 0.07], [0.18, 2093, 0.06]]) sndPing(ac, t + d, hz, v, 0.7);
  },
  wind(ac, t) {
    const len = 3.6,
      b = ac.createBuffer(1, Math.floor(ac.sampleRate * len), ac.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain();
    src.buffer = b;
    f.type = 'bandpass';
    f.Q.value = 1.4;
    f.frequency.setValueAtTime(260, t);
    f.frequency.linearRampToValueAtTime(720, t + 1.3);
    f.frequency.linearRampToValueAtTime(300, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 1.1);
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g).connect(ac.destination);
    src.start(t);
  },
};
function sound(k) {
  const ac = sndCtx();
  if (ac) SOUNDS[k](ac, ac.currentTime + 0.01);
}
function buzz(ms) {
  try {
    if (sndOn() && navigator.vibrate) navigator.vibrate(ms);
  } catch (e) {}
}
const sndSettings = () =>
  `<div class="field"><span>Sounds and vibration</span><div class="row"><div class="seg"><button data-snd="on" aria-pressed="${sndOn()}">On</button><button data-snd="off" aria-pressed="${!sndOn()}">Off</button></div></div><small>A carabiner click when you clear a camp, wind when you reach a new zone.</small></div>`;
document.addEventListener('click', e => {
  const b = e.target.closest('#modal [data-snd]');
  if (!b) return;
  putSettings({ snd: b.dataset.snd });
  renderModal();
  sound('click');
});

/* The house band. Each arm plays one instrument, and only while that arm is working,
   so the arrangement you hear is the shift you recorded. Everything is synthesised. */
(function (root) {
'use strict';
let ac = null, master, wet, noiseBuf, sizzle, pour, muted = false;
const STEP = 9;                                    // sim ticks per sixteenth: exactly 100 bpm at 60 ticks a second
const CH = [[41, 'maj'], [38, 'min'], [43, 'min'], [36, 'dom'], [45, 'min'], [38, 'dom'], [43, 'min'], [36, 'dom']];
const TONES = { maj: [0, 4, 7, 11], min: [0, 3, 7, 10], dom: [0, 4, 7, 10] };
const f = m => 440 * Math.pow(2, (m - 69) / 12);

function start() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = root.AudioContext || root.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = muted ? 0 : .8;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
  master.connect(comp); comp.connect(ac.destination);
  const len = ac.sampleRate * 1.1, ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  const conv = ac.createConvolver(); conv.buffer = ir; wet = ac.createGain(); wet.gain.value = .16; wet.connect(conv); conv.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const n = noiseBuf.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  sizzle = bed(4200, .7); pour = bed(900, 1.5);
}
function bed(freq, q) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; b.type = 'bandpass'; b.frequency.value = freq; b.Q.value = q; g.gain.value = 0;
  s.connect(b); b.connect(g); g.connect(master); s.start(); return g;
}
function tone(type, freq, t, dur, vol, o) {
  o = o || {};
  const os = ac.createOscillator(), g = ac.createGain();
  os.type = type; os.frequency.setValueAtTime(freq, t);
  if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || dur));
  if (o.vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.4; lg.gain.value = freq * o.vib; l.connect(lg); lg.connect(os.frequency); l.start(t + .08); l.stop(t + dur + .1); }
  const a = o.a || .005;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a);
  if (o.hold) g.gain.setValueAtTime(vol, t + Math.max(a, dur * .7));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out = os;
  if (o.lp) { const b = ac.createBiquadFilter(); b.type = o.ft || 'lowpass'; b.frequency.value = o.lp; b.Q.value = o.q || 1; os.connect(b); out = b; }
  out.connect(g); g.connect(master); g.connect(wet);
  os.start(t); os.stop(t + dur + .05);
}
function noise(t, dur, vol, freq, q, type) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; b.type = type || 'bandpass'; b.frequency.value = freq; b.Q.value = q || 1;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(b); b.connect(g); g.connect(master); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
}
const rnd = (a, b) => { let h = a * 374761393 + b * 668265263; h = (h ^ h >>> 13) * 1274126177; return ((h ^ h >>> 16) >>> 0) / 4294967296; };

// phrases: [sixteenth, chord-tone index, length in sixteenths]
const RIFF = [
  [[0, 0, 3], [3, 1, 1], [4, 2, 4], [10, 3, 2], [12, 2, 3]], [[2, 2, 2], [4, 1, 2], [6, 0, 6]],
  [[0, 3, 2], [2, 2, 2], [4, 3, 6], [12, 1, 3]], [[6, 0, 2], [8, 1, 2], [10, 2, 2], [12, 3, 4]],
];
/* Called once for every sixteenth of simulated time that goes by. level(k) is how busy arm k is, 0..1. */
function beat(i, level, rate) {
  if (!ac || muted || ac.state !== 'running') return;
  const s = i % 16, bar = Math.floor(i / 16), [r, q] = CH[bar % 8], T = TONES[q], six = .15 / (rate || 1);
  const t = ac.currentTime + .02 + (s % 2 ? six * .28 : 0);
  const L = k => Math.min(1, Math.max(0, level(k)) * 1.25), on = k => L(k) > .12;
  if (s === 4 || s === 12) noise(t, .05, .09, 2300, 5);                                   // finger snaps, always
  if (on(0) && s % 4 === 0) { const n = [0, 4, 7, s === 12 ? T[3] : 9][s / 4]; const m = s === 12 ? CH[(bar + 1) % 8][0] + 1 : r + n; tone('triangle', f(m), t, six * 3.6, .34 * L(0)); tone('sine', f(m), t, six * 3, .2 * L(0)); }
  if (on(1) && (s % 4 === 0 || s % 4 === 3)) noise(t, s % 8 === 4 ? .13 : .05, (s % 8 === 4 ? .11 : .06) * L(1), 7600, .8, 'highpass');
  if (on(2) && (s === 0 || s === 6 || (s === 11 && bar % 2))) for (let n = 1; n < 4; n++) { const m = r + 24 + T[n]; tone('sine', f(m), t + n * .012, 1.1, .075 * L(2)); tone('sine', f(m) * 4, t + n * .012, .18, .018 * L(2)); }
  if (on(3)) for (const [a, d, len] of RIFF[bar % 4]) if (a === s) tone('square', f(r + 24 + T[d]), t, six * len, .055 * L(3), { lp: 1500, a: .03, hold: 1, vib: .005 });
  if (on(4) && [0, 3, 6, 10, 12, 14].includes(s) && rnd(bar, s) > .2) { const h = s === 6 || s === 14; tone('sine', h ? 330 : 205, t, .18, .22 * L(4), { to: h ? 250 : 150, glide: .07 }); }
  if (on(5) && [2, 7, 10, 15].includes(s) && rnd(bar + 40, s) > .25) for (const n of [1, 2, 3]) tone('triangle', f(r + 12 + T[n]), t, .3, .1 * L(5), { lp: 2600 });
  if (on(6)) for (const [a, d, len] of RIFF[(bar + 2) % 4]) if (a === s && bar % 2) tone('sawtooth', f(r + 24 + T[(d + 1) % 4]), t, six * len, .06 * L(6), { lp: 1500, ft: 'bandpass', q: 2.4, a: .02, hold: 1, vib: .006 });
  if (on(7)) for (const [a, d, len] of RIFF[(bar + 1) % 4]) if (a === s) tone('sine', f(r + 48 + T[d]), t, six * len, .045 * L(7), { a: .04, hold: 1, vib: .012 });
}
function beds(cooking, pouring) {
  if (!ac) return;
  sizzle.gain.setTargetAtTime(Math.min(.05, cooking * .018), ac.currentTime, .08);
  pour.gain.setTargetAtTime(pouring ? .09 : 0, ac.currentTime, .05);
}
const FX = {
  grab: t => tone('sine', 420, t, .07, .09, { to: 640 }), drop: t => tone('sine', 300, t, .08, .1, { to: 170 }), pass: t => tone('sine', 520, t, .08, .08, { to: 780 }),
  plop: t => { tone('sine', 240, t, .12, .16, { to: 130 }); noise(t, .05, .05, 800); }, splash: t => { noise(t, .22, .13, 1000, .8); tone('sine', 380, t, .14, .1, { to: 160 }); },
  chop: t => { tone('triangle', 900, t, .04, .16, { to: 500 }); noise(t, .03, .1, 2600, 2); }, cut: t => tone('triangle', 660, t, .1, .1, { to: 990 }),
  shake: t => noise(t, .05, .12, 5200, 2), syrup: t => tone('sine', 300, t, .3, .13, { to: 600 }), stir: t => tone('sine', 190, t, .1, .08, { to: 240 }),
  soup: t => [0, 4, 7].forEach((n, i) => tone('sine', f(65 + n), t + i * .06, .3, .08)), filled: t => tone('sine', 500, t, .14, .1, { to: 900 }),
  cooked: t => [0, 5].forEach((n, i) => tone('triangle', f(77 + n), t + i * .07, .14, .09)), burnt: t => { noise(t, .4, .14, 1500, .6); tone('sawtooth', 140, t, .3, .06, { to: 70, lp: 600 }); },
  chomp: t => { noise(t, .06, .2, 500, 1); tone('square', 130, t, .09, .1, { to: 60, lp: 700 }); }, munch: t => [0, .09, .18].forEach(d => noise(t + d, .04, .16, 1900, 3)),
  arrive: t => tone('triangle', f(72), t, .12, .07), served: t => [0, 4, 7, 12].forEach((n, i) => tone('triangle', f(65 + n), t + i * .055, .32, .13)),
  refuse: t => [0, -1].forEach((n, i) => tone('square', f(56 + n), t + i * .13, .13, .06, { lp: 900 })), leave: t => [0, -2, -5].forEach((n, i) => tone('triangle', f(60 + n), t + i * .15, .22, .11)),
  fumble: t => tone('sine', 260, t, .32, .13, { to: 150, vib: .12 }), snap: t => noise(t, .06, .25, 2300, 5),
  win: t => [0, 4, 7, 9, 12, 16].forEach((n, i) => tone('triangle', f(65 + n), t + i * .085, .5, .13)),
};
const fx = n => { if (ac && !muted && FX[n]) FX[n](ac.currentTime + .005); };
function mute(m) { muted = m; if (ac) master.gain.setTargetAtTime(m ? 0 : .8, ac.currentTime, .02); }
root.Band = { STEP, start, beat, beds, fx, mute, get muted() { return muted; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);

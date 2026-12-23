/* All the pictures. World units, origin at Dolores, about 505 units to each edge. */
(function (root) {
'use strict';
const { polar, dist, wrap, armAngle, REACH, RMIN, RMAX, R_STATION, COOK, CHOPS, STIR, POUR, SHAKES, inBox, byId } = root.Sim;
const { ARMS } = root.Diner;
const TAU = Math.PI * 2, HALF = 505;
const C = { sea: '#14646b', sea2: '#0f565e', deep: '#0a3a42', cream: '#f8e6b8', cream2: '#efd59a', red: '#e2472f', red2: '#b92f22', red3: '#f5795a', ink: '#2c1a17', steel: '#cfd8d6', steel2: '#8fa3a3', iron: '#35393d' };
let c, still = false;

const circ = (x, y, r, f, s, w) => { c.beginPath(); c.arc(x, y, r, 0, TAU); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = w || 2; c.stroke(); } };
const ell = (x, y, a, b, f, rot, s, w) => { c.beginPath(); c.ellipse(x, y, a, b, rot || 0, 0, TAU); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = w || 2; c.stroke(); } };
const box = (x, y, w, h, r, f, s, lw) => { c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, r); if (f) { c.fillStyle = f; c.fill(); } if (s) { c.strokeStyle = s; c.lineWidth = lw || 2; c.stroke(); } };
const line = (pts, s, w) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = s; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
const at = (x, y, f, s, r) => { c.save(); c.translate(x, y); if (r) c.rotate(r); if (s) c.scale(s, s); f(); c.restore(); };
const arc = (x, y, r, v, col, w, back) => { if (back) circ(x, y, r, null, back, w); c.beginPath(); c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, v)); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); };

/* ---------- food and crockery, all centred on 0,0 ---------- */
const FOOD = {
  batter() { ell(2, 4, 21, 17, '#0002'); ell(0, 0, 20, 16, '#f3dfa9'); ell(-3, -3, 13, 9, '#fbeec6'); },
  flapjack() { ell(2, 4, 24, 20, '#0002'); ell(0, 0, 24, 20, '#b96f25'); ell(-1, -1.5, 21, 17, '#e0a04a'); ell(-5, -5, 9, 5, '#efbc6c', -.3); },
  egg() { ell(2, 4, 13, 16, '#0002'); ell(0, 0, 13, 17, '#f4e9d8'); ell(-4, -5, 4, 6, '#fff'); circ(4, 4, 1.4, '#c9a982'); circ(-1, 8, 1.1, '#c9a982'); circ(6, -3, 1, '#c9a982'); },
  fried() { c.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = 21 + Math.sin(a * 3 + 1) * 3 + Math.sin(a * 5) * 1.6; c.lineTo(Math.cos(a) * r, Math.sin(a) * r * .86); } c.fillStyle = '#fffdf4'; c.fill(); c.strokeStyle = '#e2cfa0'; c.lineWidth = 1.5; c.stroke(); circ(2, -1, 8.5, '#f5a623'); circ(-1, -4, 2.4, '#ffd77a'); },
  kelp() { for (const [x, r] of [[-7, -.25], [0, 0], [7, .25]]) at(x, 0, () => { c.beginPath(); c.moveTo(0, 21); c.bezierCurveTo(-13, 10, 11, 4, -2, -8); c.bezierCurveTo(-9, -15, 3, -20, 1, -24); c.bezierCurveTo(12, -14, 3, -10, 6, -2); c.bezierCurveTo(13, 9, -1, 10, 4, 21); c.fillStyle = x ? '#3f7d3a' : '#5a9b45'; c.fill(); }, 1, r); },
  kelpcut() { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 3 + i * 1.7; at(Math.cos(a) * r, Math.sin(a) * r * .8, () => { c.beginPath(); c.arc(0, 0, 6, .4, 3.6); c.strokeStyle = i % 2 ? '#4c8f3f' : '#7dbb58'; c.lineWidth = 4.5; c.lineCap = 'round'; c.stroke(); }, 1, a); } },
  burnt() { ell(0, 0, 21, 17, '#1d1614'); ell(-3, -3, 14, 9, '#35281f'); circ(5, 3, 2, '#5b2f1c'); },
  syrup() { c.beginPath(); c.moveTo(-15, -2); c.bezierCurveTo(-12, -15, 10, -15, 14, -4); c.bezierCurveTo(20, 6, 9, 5, 8, 11); c.bezierCurveTo(6, 17, 0, 14, 0, 8); c.bezierCurveTo(-3, 4, -8, 12, -12, 8); c.closePath(); c.fillStyle = '#7a2d0dcc'; c.fill(); ell(-4, -6, 5, 2, '#d9813e', -.3); },
};
function plateful(list) {
  const base = list.filter(k => k !== 'syrup'), n = base.length;
  base.slice().sort((a, b) => ['flapjack', 'batter', 'burnt', 'kelp', 'kelpcut', 'egg', 'fried'].indexOf(a) - ['flapjack', 'batter', 'burnt', 'kelp', 'kelpcut', 'egg', 'fried'].indexOf(b))
    .forEach((k, i) => at(n > 1 ? Math.cos(i * TAU / n + 2.6) * 8.5 : 0, n > 1 ? Math.sin(i * TAU / n + 2.6) * 7 : 0, FOOD[k], n > 2 ? .72 : n > 1 ? .82 : .95));
  if (list.includes('syrup')) at(0, -1, FOOD.syrup, .95);
}
const VES = {
  plate(it) { ell(3, 5, 36, 35, '#0002'); circ(0, 0, 35, '#fffdf6'); circ(0, 0, 32, null, '#4aa9a4', 2.5); circ(0, 0, 23, '#f0ebdf'); plateful(it.c || []); },
  bowl(it) { ell(3, 5, 31, 30, '#0002'); circ(0, 0, 30, '#3f86b8'); circ(0, 0, 25, '#2d6890'); if ((it.c || []).includes('soup')) { circ(0, 0, 24, '#86ad4c'); at(-5, -3, FOOD.kelpcut, .45); at(8, 6, FOOD.kelpcut, .35); } },
  mug(it) { const f = (it.c || []).includes('coffee') ? 1 : (it.fill || 0) / POUR; c.beginPath(); c.arc(22, 0, 9, -1.8, 1.8); c.strokeStyle = '#f0a04b'; c.lineWidth = 6; c.stroke(); circ(0, 0, 21, '#f0a04b'); circ(0, 0, 16, '#c97a2c'); if (f > 0) circ(0, 0, 5 + 10.5 * f, '#43241a'); if (f >= 1) ell(-4, -5, 5, 2, '#8a5a3c', -.5); },
};
const TOOL = {
  knife() { at(0, 0, () => { c.beginPath(); c.moveTo(-9, 8); c.lineTo(-9, -36); c.quadraticCurveTo(9, -26, 9, 8); c.closePath(); c.fillStyle = '#e6eceb'; c.fill(); c.strokeStyle = C.steel2; c.lineWidth = 1.5; c.stroke(); box(0, 21, 13, 28, 5, '#8a3b22'); circ(0, 15, 1.8, '#f0d9a8'); circ(0, 27, 1.8, '#f0d9a8'); }); },
  ladle() { line([[0, 2], [15, -40]], '#7c8d8d', 8); line([[0, 2], [15, -40]], C.steel, 5); circ(0, 2, 14, C.steel2); circ(-1, 1, 11, '#e2e9e7'); },
  syrupb() { ell(3, 5, 17, 23, '#0002'); box(0, 4, 32, 40, 11, '#8c3a12'); box(-7, 3, 6, 28, 3, '#c96a2d'); box(0, -21, 13, 13, 3, '#f2c94c'); box(0, 7, 26, 16, 2, '#fff3d0'); c.fillStyle = '#8c3a12'; c.font = '700 10px sans-serif'; c.textAlign = 'center'; c.fillText('SLOW', 0, 11); },
};
function crab(t, held) {
  const w = Math.sin(t * .35) * 3;
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) line([[s * 14, i * 6 - 2], [s * (27 + (held ? w : 0)), i * 8 - 6 + (i % 2 ? w : -w)], [s * 31, i * 9 + 3 + (i % 2 ? w : -w)]], '#4b3a8c', 4); line([[s * 14, -7], [s * 25, -19]], '#5b48a8', 6); at(s * 27, -25 + (held ? w : 0), () => { circ(0, 0, 9, '#6d58c4'); c.beginPath(); c.moveTo(0, 0); c.lineTo(-5, -12); c.lineTo(5, -12); c.fillStyle = held ? '#0000' : C.cream; c.fill(); }); }
  ell(0, 0, 23, 17, '#6d58c4'); ell(-3, -5, 15, 8, '#8a78dc');
  for (const s of [-1, 1]) { line([[s * 6, -12], [s * 7, -20]], '#6d58c4', 3); circ(s * 7, -21, 4.5, '#fff'); circ(s * 7 + 1, -21, 2.2, C.ink); }
  c.beginPath(); held ? c.arc(0, 8, 5, Math.PI, 0) : c.arc(0, 3, 5, .2, Math.PI - .2); c.strokeStyle = C.ink; c.lineWidth = 2; c.stroke();
}
function item(it, S) {
  if (it.kind === 'egg' && it.cook > 0) { c.globalAlpha = .45 + .5 * it.cook / COOK.egg[0]; at(0, 0, FOOD.fried, .7 + .3 * it.cook / COOK.egg[0]); c.globalAlpha = 1; }
  else if (FOOD[it.kind]) FOOD[it.kind]();
  else if (VES[it.kind]) VES[it.kind](it);
  else if (TOOL[it.kind]) TOOL[it.kind]();
  else if (it.kind === 'crab') crab(S ? S.t : 0, it.held != null);
}

/* ---------- stations ---------- */
const STN = {
  batter() { circ(3, 5, 44, '#0002'); circ(0, 0, 43, '#3f86b8'); circ(0, 0, 37, '#f3dfa9'); ell(-7, -8, 17, 10, '#fbeec6', -.4); line([[4, 4], [34, -36]], '#a5672f', 8); },
  egg() { box(3, 5, 82, 62, 8, '#0002'); box(0, 0, 82, 62, 8, '#9d8f84'); for (let i = 0; i < 6; i++) at((i % 3 - 1) * 25, i < 3 ? -14 : 14, () => { circ(0, 0, 11, '#7b6f66'); at(0, 0, FOOD.egg, .66); }); },
  kelp() { box(3, 5, 80, 64, 10, '#0002'); box(0, 0, 80, 64, 10, '#a5672f'); box(0, 0, 68, 52, 6, '#5e3a1c'); for (const x of [-22, 0, 22]) at(x, 0, FOOD.kelp, 1.05, x * .012); },
  plates() { for (let i = 3; i >= 0; i--) at(i * 2.2, i * 3.2, () => VES.plate({})); },
  bowls() { for (let i = 3; i >= 0; i--) at(i * 2.2, i * 3.2, () => VES.bowl({})); },
  mugs() { box(3, 5, 84, 74, 12, '#0002'); box(0, 0, 84, 74, 12, C.steel2); box(0, 0, 76, 66, 9, C.steel); for (const [x, y] of [[-20, -16], [17, -16], [-20, 17], [17, 17]]) at(x, y, () => VES.mug({}), .68); },
  griddle() { box(4, 6, 144, 108, 12, '#0003'); box(0, 0, 142, 106, 12, C.steel2); box(0, 0, 130, 94, 8, C.iron); for (let i = 0; i < 3; i++) box(0, -28 + i * 28, 118, 3, 1, '#42474c'); box(-28, -36, 50, 5, 2, '#5b636a'); },
  board() { box(4, 6, 134, 96, 12, '#0003'); box(0, 0, 132, 94, 12, '#c98b4b'); box(0, 0, 122, 84, 8, '#dba764'); for (const y of [-26, -8, 12, 29]) line([[-54, y], [54, y + 3]], '#c98b4b', 2); },
  tap(S) { box(4, 6, 104, 98, 14, '#0003'); box(0, -14, 102, 70, 14, C.red2); box(0, -18, 94, 58, 11, C.red); box(-20, 26, 48, 44, 9, C.steel2); box(-20, 26, 40, 36, 7, '#5d6f70'); box(-20, -2, 14, 18, 4, C.steel); box(-24, -28, 38, 18, 4, C.cream); c.fillStyle = C.red2; c.font = '800 11px sans-serif'; c.textAlign = 'center'; c.fillText('JOE', -24, -24); },
  pot(S) { circ(4, 6, 60, '#0003'); box(0, 0, 138, 22, 10, C.steel2); circ(0, 0, 59, C.steel2); circ(0, 0, 53, '#dfe7e5'); const p = S.pot, q = p.serv > 0 || p.raw > 0; circ(0, 0, 47, q ? '#86ad4c' : '#4f8f98'); circ(-10, -12, 12, q ? '#9cc25c' : '#67a5ac'); if (p.raw > 0) for (let i = 0; i < 4; i++) at(Math.cos(i * 1.7 + p.prog * .012) * 27, Math.sin(i * 1.7 + p.prog * .012) * 27, FOOD.kelpcut, .55); },
  syrup() { circ(0, 0, 32, '#d8b876'); circ(0, 0, 26, null, '#b98f46', 2); },
  clam(S, x) { const o = x || 0; ell(4, 8, 54, 42, '#0002'); at(0, 0, () => { c.beginPath(); c.moveTo(-50, 8); for (let i = 0; i <= 6; i++) { const a = Math.PI + i * Math.PI / 6; c.quadraticCurveTo(Math.cos(a - .26) * 60, 4 + Math.sin(a - .26) * 52, Math.cos(a) * 50, 4 + Math.sin(a) * 44); } c.closePath(); c.fillStyle = '#b57fa6'; c.fill(); ell(0, 6, 43, 27, '#7b2f4e'); ell(0, 14, 27, 13, '#e97f8d'); circ(-15, -23, 6, '#fff'); circ(15, -23, 6, '#fff'); circ(-14, -22, 3, C.ink); circ(16, -22, 3, C.ink); const y = 14 - o * 12; c.beginPath(); c.moveTo(-50, y); c.quadraticCurveTo(0, y + 22 - o * 18, 50, y); c.quadraticCurveTo(38, 45, 0, 46); c.quadraticCurveTo(-38, 45, -50, y); c.fillStyle = '#c997bb'; c.fill(); for (const u of [-22, 0, 22]) line([[u * .9, 28], [u * .6, 42]], '#b57fa6', 3); }); },
};
const LABEL = { batter: 'Batter', egg: 'Eggs', kelp: 'Kelp', plates: 'Plates', bowls: 'Bowls', mugs: 'Mugs', griddle: 'Griddle', board: 'Chopping board', tap: 'Coffee lever', pot: 'Pot', syrup: 'Syrup', clam: 'Clam (eats mistakes)' };

/* ---------- customers ---------- */
const WHO = {
  puffer(m) { const r = 30 + (1 - m) * 9; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; line([[Math.cos(a) * r * .9, Math.sin(a) * r * .9], [Math.cos(a) * (r + 4 + (1 - m) * 5), Math.sin(a) * (r + 4 + (1 - m) * 5)]], '#c9912a', 4); } circ(0, 0, r, '#f2c14e'); ell(0, r * .42, r * .72, r * .5, '#fff1c9'); at(-r, 2, () => ell(-4, 0, 8, 11, '#e0a035')); at(r, 2, () => ell(4, 0, 8, 11, '#e0a035')); eyes(12, -7, 8, m); mouth(0, 9, 6, m); },
  turtle(m) { ell(0, 16, 42, 26, '#5a7d3a'); for (const x of [-22, 0, 22]) ell(x, 20, 9, 12, '#74994a'); ell(0, -4, 26, 28, '#9cc06a'); ell(-6, -14, 12, 8, '#b4d385', -.3); eyes(10, -7, 6.5, m); mouth(0, 9, 8, m); },
  eel(m) { c.beginPath(); c.moveTo(-26, 42); c.bezierCurveTo(-34, 4, -26, -34, 2, -34); c.bezierCurveTo(30, -34, 30, 2, 12, 8); c.bezierCurveTo(4, 14, 8, 30, 8, 42); c.closePath(); c.fillStyle = '#3b8f86'; c.fill(); for (const [x, y] of [[-20, 12], [-12, 28], [-16, -6], [0, 34]]) circ(x, y, 4, '#f4c95d'); c.beginPath(); c.moveTo(-24, -10); c.quadraticCurveTo(-14, -48, 8, -36); c.lineTo(2, -31); c.quadraticCurveTo(-14, -30, -24, -10); c.fillStyle = '#e8845c'; c.fill(); at(5, -12, () => { eyes(9, -5, 6, m); mouth(0, 9, 8, m); }); },
  seal(m) { ell(0, 24, 34, 24, '#6c7685'); circ(0, -4, 29, '#8c97a6'); ell(-7, -16, 13, 8, '#a9b3c0', -.3); eyes(12, -8, 6, m, C.ink); ell(-7, 7, 10, 8, '#c3cbd4'); ell(7, 7, 10, 8, '#c3cbd4'); ell(0, 1, 6, 4, C.ink); for (const s of [-1, 1]) for (const y of [4, 9]) line([[s * 12, y], [s * 28, y - 3 + (y - 4)]], '#fff9', 1.5); mouth(0, 15, 5, m); },
  blob(m) { c.beginPath(); c.moveTo(-34, 38); c.bezierCurveTo(-46, 0, -28, -34, 0, -34); c.bezierCurveTo(28, -34, 46, 0, 34, 38); c.closePath(); c.fillStyle = '#eea9a4'; c.fill(); ell(-10, -18, 12, 8, '#f7c8c1', -.4); eyes(15, -9, 5.5, m); ell(0, 8, 9, 12, '#d98680'); c.beginPath(); c.moveTo(-18, 26 - m * 2); c.quadraticCurveTo(0, 18 - m * -8, 18, 26 - m * 2); c.strokeStyle = '#9d4a48'; c.lineWidth = 3; c.stroke(); circ(15, -9, 10, null, '#f2c94c', 2.5); line([[24, -4], [28, 20]], '#f2c94c', 1.5); at(-8, -37, () => { ell(0, 0, 24, 9, '#4a2f6b', -.12); circ(2, -9, 3, '#4a2f6b'); }); },
};
function eyes(dx, y, r, m, col) {
  for (const s of [-1, 1]) { circ(s * dx, y, r, col || '#fff'); circ(s * dx + (col ? -2 : 0), y + (col ? -2 : 1), col ? r * .3 : r * .5, col ? '#fff' : C.ink); if (m < .35) line([[s * (dx - r), y - r + 1], [s * (dx + r), y - r - 4]].map((p, i) => [p[0], p[1] + (i ? -1 : 3)]), C.ink, 3); }
}
function mouth(x, y, w, m) { c.beginPath(); if (m > .55) c.arc(x, y - 2, w, .25, Math.PI - .25); else if (m > .3) { c.moveTo(x - w, y + 3); c.lineTo(x + w, y + 3); } else c.arc(x, y + 9, w, Math.PI + .3, -.3); c.strokeStyle = C.ink; c.lineWidth = 2.6; c.lineCap = 'round'; c.stroke(); }

function order(cu) {                                   // the little picture of what they want
  if (cu.v === 'plate') VES.plate({ c: cu.want }); else VES[cu.v]({ c: cu.want });
}

/* ---------- the room (drawn once per kitchen, then reused) ---------- */
let room = null, roomKey = '';
function buildRoom(S, px) {
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const keep = c; c = cv.getContext('2d'); c.scale(px / (2 * HALF), px / (2 * HALF)); c.translate(HALF, HALF);
  c.fillStyle = C.sea; c.fillRect(-HALF, -HALF, 2 * HALF, 2 * HALF);
  for (let i = -8; i < 8; i++) for (let j = -8; j < 8; j++) if (i + j & 1) { c.fillStyle = C.sea2; c.fillRect(i * 72, j * 72, 72, 72); }
  const g = c.createRadialGradient(-120, -160, 100, 0, 0, 720); g.addColorStop(0, '#9fe0d033'); g.addColorStop(.6, '#0000'); g.addColorStop(1, '#04252a99'); c.fillStyle = g; c.fillRect(-HALF, -HALF, 2 * HALF, 2 * HALF);
  for (const s of S.seats) { const p = polar(s.deg, 440); circ(p.x + 5, p.y + 9, 45, '#0003'); circ(p.x, p.y, 44, C.steel2); circ(p.x, p.y, 40, C.steel); circ(p.x, p.y, 35, C.red2); circ(p.x - 3, p.y - 4, 29, C.red); }
  circ(7, 13, 400, '#04252a66'); circ(0, 0, 400, C.steel2); circ(0, 0, 396, '#eef3f1'); circ(0, 0, 389, C.steel2); circ(0, 0, 385, C.cream);
  c.save(); c.beginPath(); c.arc(0, 0, 385, 0, TAU); c.clip();
  const r = root.Diner.rng(5), cols = ['#e9a98f', '#8cc4b8', '#e8c26a'];
  for (let i = 0; i < 150; i++) { const a = r() * TAU, d = 120 + r() * 262; at(Math.cos(a) * d, Math.sin(a) * d, () => { c.beginPath(); c.moveTo(-11, 5); c.quadraticCurveTo(0, -11, 11, 5); c.quadraticCurveTo(0, -3, -11, 5); c.fillStyle = cols[i % 3]; c.globalAlpha = .5; c.fill(); }, .9, r() * TAU); }
  c.globalAlpha = 1; c.restore();
  circ(0, 0, 118, C.steel2); circ(0, 0, 114, '#eef3f1'); circ(0, 0, 108, C.steel2); circ(0, 0, 105, C.deep); circ(0, 6, 92, '#0d4750');
  for (const s of S.seats) at(s.x, s.y, () => { box(0, 0, 88, 76, 9, '#d9553b'); box(0, 0, 80, 68, 6, null, '#ffd9b8', 2); }, 1, s.deg * Math.PI / 180 - Math.PI / 2);
  for (const n in S.st) if (n !== 'pot' && n !== 'clam') at(S.st[n].x, S.st[n].y, () => STN[n](S));
  c = keep; return cv;
}

/* ---------- arms: a soft rope between shoulder and tip ---------- */
const N = 15;
let ropes = null;
function resetRopes(S) {
  ropes = S.arms.map(a => { const A = armAngle(a.k), s = { x: Math.cos(A) * 56, y: Math.sin(A) * 56 }, p = []; for (let i = 0; i < N; i++) { const u = i / (N - 1); const x = s.x + (a.x - s.x) * u, y = s.y + (a.y - s.y) * u; p.push({ x, y, ox: x, oy: y }); } return { p, curl: 1 }; });
  for (let i = 0; i < 25; i++) S.arms.forEach(a => moveRope(a, a.x, a.y, 1));
}
function moveRope(a, tx, ty, now) {
  const R = ropes[a.k], p = R.p, A = armAngle(a.k), sx = Math.cos(A) * 56, sy = Math.sin(A) * 56, d = Math.hypot(tx - sx, ty - sy);
  const L = Math.max(d * 1.05, a.rest ? 95 : 128) / (N - 1), side = a.k % 2 ? 1 : -1;
  for (let i = 1; i < N - 1; i++) {
    const q = p[i], u = i / (N - 1), vx = (q.x - q.ox) * .8, vy = (q.y - q.oy) * .8; q.ox = q.x; q.oy = q.y;
    const w = still ? 0 : Math.sin(now * .0021 + a.k * 1.7 + u * 5) * .22, nx = -(ty - sy) / (d || 1), ny = (tx - sx) / (d || 1);
    q.x += vx + nx * w + Math.cos(A) * .35 * (1 - u) + nx * side * .08; q.y += vy + ny * w + Math.sin(A) * .35 * (1 - u) + ny * side * .08;
  }
  for (let n = 0; n < 9; n++) {
    p[0].x = sx; p[0].y = sy; p[N - 1].x = tx; p[N - 1].y = ty;
    for (let i = 0; i < N - 1; i++) pull(p[i], p[i + 1], L, i === 0 ? 1 : i === N - 2 ? 2 : 0, 1);
    for (let i = 0; i < N - 2; i++) pull(p[i], p[i + 2], L * 1.97, i === 0 ? 1 : i === N - 3 ? 2 : 0, .3);
  }
  for (let i = 1; i < N - 1; i++) { const r = Math.hypot(p[i].x, p[i].y); if (r < 62) { p[i].x *= 62 / (r || 1); p[i].y *= 62 / (r || 1); } }
  p[0].x = sx; p[0].y = sy; p[N - 1].x = tx; p[N - 1].y = ty;
  R.curl += ((a.held != null || a.lever ? .35 : a.rest ? 1 : a.grip ? .5 : .75) - R.curl) * .15;
}
function pull(a, b, L, fix, k) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, e = (d - L) / d * k; if (k < 1 && d > L) return;
  const wa = fix === 1 ? 0 : fix === 2 ? 1 : .5, wb = 1 - wa; a.x += dx * e * wa; a.y += dy * e * wa; b.x -= dx * e * wb; b.y -= dy * e * wb;
}
function drawArm(a, mood, lit, dim) {
  const p = ropes[a.k].p, q = p.map(o => [o.x, o.y]), e = p[N - 1], f = p[N - 3], curl = ropes[a.k].curl, s = a.k % 2 ? 1 : -1;
  let ang = Math.atan2(e.y - f.y, e.x - f.x), x = e.x, y = e.y;
  for (let i = 1; i <= 11; i++) { ang += s * curl * (.16 + i * .062); const l = 5.4 - i * .22; x += Math.cos(ang) * l; y += Math.sin(ang) * l; q.push([x, y]); }
  const M = q.length, wid = i => i < N ? 21 - 12.5 * Math.pow(i / (N - 1), .85) : 8.5 * (1 - (i - N + 1) / (M - N + 1)) + 1.4, L = [], R = [], mid = [];
  for (let i = 0; i < M; i++) { const u = q[Math.max(0, i - 1)], v = q[Math.min(M - 1, i + 1)], h = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, nx = -(v[1] - u[1]) / h, ny = (v[0] - u[0]) / h, w = wid(i); L.push([q[i][0] + nx * w, q[i][1] + ny * w]); R.push([q[i][0] - nx * w, q[i][1] - ny * w]); mid.push([nx, ny]); }
  const body = (dx, dy) => { c.beginPath(); smooth(L, dx, dy, true); smooth(R.slice().reverse(), dx, dy, false); c.closePath(); };
  c.globalAlpha = 1; body(7, 11); c.fillStyle = '#3a120c2e'; c.fill();
  body(0, 0); c.fillStyle = mood.b; c.fill(); if (lit) { c.strokeStyle = '#fff'; c.lineWidth = 5; c.stroke(); body(0, 0); c.fill(); }
  c.beginPath(); smooth(q.map((o, i) => [o[0] - mid[i][0] * wid(i) * .3 * s - 1, o[1] - mid[i][1] * wid(i) * .3 * s - 2]), 0, 0, true); c.strokeStyle = mood.h; c.lineWidth = 5; c.lineCap = 'round'; c.globalAlpha = .55; c.stroke(); c.globalAlpha = 1;
  for (let i = 2; i < M - 2; i++) { const w = wid(i); if (i === N - 4 || i === N - 3) continue; circ(q[i][0] + mid[i][0] * w * .62 * s, q[i][1] + mid[i][1] * w * .62 * s, Math.max(1.2, w * .27), '#ffd3bd'); }
  const b = N - 4; c.beginPath(); c.moveTo(...L[b]); c.lineTo(...L[b + 1]); c.lineTo(...R[b + 1]); c.lineTo(...R[b]); c.closePath(); c.fillStyle = c.strokeStyle = ARMS[a.k].col; c.lineWidth = 5; c.lineJoin = 'round'; c.fill(); c.stroke();
}
function smooth(p, dx, dy, move) { p.forEach((o, i) => { const x = o[0] + dx, y = o[1] + dy; if (!i) move ? c.moveTo(x, y) : c.lineTo(x, y); else { const n = p[Math.min(p.length - 1, i + 1)]; c.quadraticCurveTo(x, y, (x + n[0] + dx) / 2, (y + n[1] + dy) / 2); } }); }

/* ---------- Dolores ---------- */
let look = { x: 0, y: 1 }, tint = 0;
const mix = (a, b, u) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - u) + parseInt(b.substr(i, 2), 16) * u).toString(16).padStart(2, '0')).join('');
function moodOf(v) { return v >= 0 ? { b: mix(C.red, '#ee6a3a', v), h: mix(C.red3, '#ffb072', v), d: C.red2 } : { b: mix(C.red, '#a99aa0', -v), h: mix(C.red3, '#d3c7ca', -v), d: mix(C.red2, '#7d6d75', -v) }; }
function head(mood, now, happy) {
  const br = still ? 0 : Math.sin(now * .0024) * 1.6;
  ell(6, 14, 80, 78, '#04252a66'); ell(0, 4, 78 + br, 74 - br * .5, mood.d); ell(0, -3, 77 + br, 72 - br * .5, mood.b); ell(-24, -30, 30, 20, mood.h, -.5);
  for (const [x, y, r] of [[48, -28, 6], [56, -8, 4], [38, -44, 4], [-58, 2, 5], [-50, 18, 3.5]]) circ(x, y, r, mood.d);
  const bl = !still && (now % 4300) < 130;
  for (const s of [-1, 1]) { const x = s * 27, y = 10; ell(x, y + 2, 22, 23, mood.d); if (bl) line([[x - 15, y + 2], [x + 15, y + 2]], C.ink, 4); else { ell(x, y, 19.5, 20.5, '#fff8e6'); box(x + look.x * 7, y + look.y * 7, 19, 9, 4.5, C.ink); circ(x + look.x * 7 - 5, y + look.y * 7 - 2, 2, '#fff'); } }
  ell(-50, 31, 10, 6, '#ff9d86aa'); ell(50, 31, 10, 6, '#ff9d86aa');
  c.beginPath(); happy >= 0 ? c.arc(0, 32, 10 + happy * 4, .25, Math.PI - .25) : c.arc(0, 48, 10, Math.PI + .3, -.3); c.strokeStyle = C.ink; c.lineWidth = 3.4; c.lineCap = 'round'; c.stroke();
  at(4, -60, () => { c.beginPath(); c.moveTo(-42, 16); c.quadraticCurveTo(-36, -18, -20, -20); c.quadraticCurveTo(0, -9, 22, -21); c.quadraticCurveTo(38, -16, 40, 13); c.quadraticCurveTo(0, 25, -42, 16); c.fillStyle = '#fffdf6'; c.fill(); c.beginPath(); c.moveTo(-41, 9); c.quadraticCurveTo(0, 18, 39.5, 6); c.lineTo(40, 13); c.quadraticCurveTo(0, 25, -42, 16); c.closePath(); c.fillStyle = '#4aa9a4'; c.fill(); }, 1, .06);
}

/* ---------- effects ---------- */
let bits = [];
const pop = (x, y, text, col) => bits.push({ x, y, text, col: col || '#fff', l: 1, vy: -.9 });
const burst = (x, y, col, n, sp) => { if (!still) for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (sp || 3) * (.4 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2.5 + Math.random() * 4, col, l: 1 }); } };
let clamShut = 0, cheer = 0;
function react(S, e) {
  if (e.type === 'fumble') pop(e.x, e.y - 26, 'Where is it?', ARMS[e.k].col);
  else if (e.type === 'served') { burst(e.x, e.y, '#ffd35c', 16, 5); pop(e.x, e.y - 30, S.t - 1 - S.cust[e.i].at < 120 ? 'Already?!' : 'Thank you!', '#fff3c4'); cheer = 1; }
  else if (e.type === 'leave') { const p = polar(S.seats[S.cust[e.i].seat].deg, 400); pop(p.x, p.y - 30, 'Hmph.', '#ffd0c4'); cheer = -1; }
  else if (e.type === 'refuse') pop(e.x, e.y - 34, 'Not what I ordered', '#ffd0c4');
  else if (e.type === 'plop' && e.raw) pop(e.x, e.y - 38, 'Still raw', '#ffd0c4');
  else if (e.type === 'cooked') pop(e.x, e.y - 24, 'Done', '#fff3c4');
  else if (e.type === 'burnt') { pop(e.x, e.y - 24, 'Burnt', '#ff9b7d'); burst(e.x, e.y, '#3b302b', 10, 2); cheer = Math.min(cheer, -.4); }
  else if (e.type === 'chop') burst(e.x, e.y, '#7dbb58', 4, 3); else if (e.type === 'shake') burst(e.x, e.y + 12, '#8c3a12', 3, 1.5);
  else if (e.type === 'splash') burst(e.x, e.y, '#b9d98a', 9, 3); else if (e.type === 'munch') { pop(e.x, e.y - 30, 'Nom', '#d8cfff'); cheer = Math.min(cheer, -.3); }
  else if (e.type === 'chomp') { clamShut = 1; burst(e.x, e.y, '#e97f8d', 6, 2.5); }
}
const calm = () => { bits = []; cheer = 0; clamShut = 0; };

/* ---------- one frame ---------- */
let last = 0;
function frame(ctx, px, S, v) {
  c = ctx; still = v.still; const now = v.now, dt = Math.min(3, (now - last) / 16.7) || 1; last = now;
  const key = px + JSON.stringify(S.day.stations) + S.day.seats; if (key !== roomKey) { room = buildRoom(S, px); roomKey = key; ropes = null; }
  if (!ropes) resetRopes(S);
  const u = v.alpha, tip = S.arms.map(a => ({ x: a.px + (a.x - a.px) * u, y: a.py + (a.y - a.py) * u }));
  c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(room, 0, 0); const k = px / (2 * HALF); c.setTransform(k, 0, 0, k, px / 2, px / 2);
  clamShut *= Math.pow(.9, dt); cheer *= Math.pow(.985, dt);
  if (S.st.pot) at(S.st.pot.x, S.st.pot.y, () => STN.pot(S)); if (S.st.clam) at(S.st.clam.x, S.st.clam.y, () => STN.clam(S, clamShut));
  if (S.st.tap) { const l = S.st.tap.lever, on = S.tap.on; line([[l.x - 10, l.y + 16], [l.x, l.y + (on ? 12 : -4)]], C.steel, 8); circ(l.x, l.y + (on ? 12 : -6), 12, '#f2c94c', C.ink, 2.5); if (on) line([[S.st.tap.spout.x, S.st.tap.spout.y - 20], [S.st.tap.spout.x, S.st.tap.spout.y]], '#43241a', 6); }
  if (v.labels) { c.font = '700 17px Figtree, sans-serif'; c.textAlign = 'center'; for (const n in S.st) { const s = S.st[n], y = s.y + (n === 'griddle' || n === 'board' ? 72 : n === 'pot' ? 80 : 66); c.lineWidth = 5; c.strokeStyle = C.cream; c.lineJoin = 'round'; c.strokeText(LABEL[n], s.x, y); c.fillStyle = C.ink; c.fillText(LABEL[n], s.x, y); } }
  if (v.sel != null && v.wedge) {                    // where the chosen arm can get to
    const A = armAngle(v.sel); c.save(); c.beginPath(); c.arc(0, 0, 396, 0, TAU); c.moveTo(Math.cos(A + REACH) * RMAX, Math.sin(A + REACH) * RMAX); c.arc(0, 0, RMAX, A + REACH, A - REACH, true); c.arc(0, 0, RMIN, A - REACH, A + REACH); c.closePath(); c.fillStyle = '#0a3a4273'; c.fill('evenodd'); c.restore();
    c.beginPath(); c.arc(0, 0, RMAX, A - REACH, A + REACH); c.arc(0, 0, RMIN + 18, A + REACH, A - REACH, true); c.closePath(); c.strokeStyle = ARMS[v.sel].col; c.lineWidth = 5; c.setLineDash([14, 10]); c.stroke(); c.setLineDash([]);
  }
  // customers
  for (const cu of S.cust) {
    const queued = S.cust.some(o => o !== cu && o.seat === cu.seat && o.at < cu.at && o.st !== 'gone' && o.st !== 'left');
    if (cu.st === 'gone' || (cu.st === 'left' && S.t - cu.t0 > 40) || (cu.st === 'soon' && (!v.labels || queued))) continue;
    const p = polar(S.seats[cu.seat].deg, 440), ghost = cu.st === 'soon', m = cu.st === 'eat' ? 1 : cu.st === 'left' ? 0 : ghost ? 1 : (cu.until - S.t) / (cu.until - cu.at);
    const inn = cu.st === 'wait' ? Math.min(1, (S.t - cu.at) / 16) : cu.st === 'left' ? 1 - (S.t - cu.t0) / 40 : 1;
    c.globalAlpha = ghost ? .38 : inn;
    const shake = cu.no && S.t - cu.no < 40 && cu.st === 'wait' ? Math.sin(S.t * .7) * 6 : 0, bob = still ? 0 : cu.st === 'eat' ? Math.sin(S.t * .5) * 4 : m < .3 ? Math.sin(S.t * .4) * 2 : 0;
    at(p.x + shake, p.y + bob, () => WHO[cu.who](m), .8 + .2 * inn);
    if (cu.st === 'eat') { at(S.seats[cu.seat].x, S.seats[cu.seat].y, () => order(cu), 1 - .75 * Math.max(0, (S.t - cu.t0 - 40) / 135)); c.globalAlpha = 1; continue; }
    if (cu.st === 'left') { c.globalAlpha = 1; continue; }
    const A = S.seats[cu.seat].deg * Math.PI / 180, s = Math.cos(A) * Math.sin(A) > 0 ? -1 : 1, bx = Math.max(-458, Math.min(458, p.x - Math.sin(A) * 86 * s)), by = Math.max(-458, Math.min(458, p.y + Math.cos(A) * 86 * s));
    c.globalAlpha = ghost ? .75 : 1; line([[bx + (p.x - bx) * .3, by + (p.y - by) * .3], [bx + (p.x - bx) * .58, by + (p.y - by) * .58]], '#fff', 13); circ(bx, by, 41, '#fff'); if (!ghost) arc(bx, by, 41, m, m > .5 ? '#4aa9a4' : m > .25 ? '#eaa22c' : '#e2472f', 7, '#d9e2df');
    at(bx, by, () => order(cu), .84); c.globalAlpha = 1;
    if (ghost) { box(bx, by + 40, 54, 22, 11, C.ink); c.fillStyle = '#fff'; c.font = '700 15px Figtree, sans-serif'; c.textAlign = 'center'; c.fillText(Math.ceil((cu.at - S.t) / 60) + ' s', bx, by + 45); }
  }
  // things lying about, crockery first so food and tools sit above it
  const z = it => it.held != null ? 9 : VES[it.kind] ? 0 : FOOD[it.kind] ? 1 : TOOL[it.kind] ? 2 : 3;
  const list = S.items.slice().sort((a, b) => z(a) - z(b));
  for (const it of list) if (it.held == null) { const x = it.px != null ? it.px + (it.x - it.px) * u : it.x, y = it.py != null ? it.py + (it.y - it.py) * u : it.y; at(x, y, () => item(it, S)); gauge(S, it); }
  if (S.st.pot && S.pot.raw > 0) arc(S.st.pot.x, S.st.pot.y, 56, S.pot.prog / STIR, '#f2b632', 7, '#0003');
  if (S.st.pot && S.pot.serv > 0) for (let i = 0; i < S.pot.serv; i++) at(S.st.pot.x - (S.pot.serv - 1) * 11 + i * 22, S.st.pot.y + 58, () => VES.bowl({ c: ['soup'] }), .36);
  // arms
  tint += ((cheer > .1 ? cheer : cheer < -.1 ? cheer : 0) - tint) * .08 * dt; const mood = moodOf(Math.max(-1, Math.min(1, tint)));
  const ord = S.arms.slice().sort((a, b) => (a.k === v.sel) - (b.k === v.sel) || (a.rest ? 0 : 1) - (b.rest ? 0 : 1));
  for (const a of ord) moveRope(a, tip[a.k].x, tip[a.k].y, now);
  for (const a of ord) { const it = a.held != null && byId(S, a.held); if (it) at(tip[a.k].x, tip[a.k].y, () => item(it, S)); drawArm(a, mood, v.sel === a.k && v.wedge); if (it) gauge(S, it, tip[a.k]); }
  const f = v.sel != null && v.wedge ? tip[v.sel] : S.arms.filter(a => !a.rest).map(a => tip[a.k])[Math.floor(now / 1400) % Math.max(1, S.arms.filter(a => !a.rest).length)] || { x: Math.sin(now * .0006) * 200, y: 160 }, h = Math.hypot(f.x, f.y) || 1;
  look.x += (f.x / h - look.x) * .12 * dt; look.y += (f.y / h - look.y) * .12 * dt;
  head(mood, now, cheer < -.1 ? -1 : Math.max(0, cheer));
  if (v.cursor) { circ(v.cursor.x, v.cursor.y, v.cursor.g ? 9 : 14, null, '#fff', 3); circ(v.cursor.x, v.cursor.y, v.cursor.g ? 11 : 16.5, null, C.ink, 2); }
  // floaters
  for (const b of bits) { b.x += (b.vx || 0) * dt; b.y += b.vy * dt; if (b.vx != null) { b.vx *= .93; b.vy *= .93; } b.l -= (b.text ? .012 : .035) * dt; c.globalAlpha = Math.max(0, Math.min(1, b.l * 2)); if (b.text) { c.font = '800 23px Figtree, sans-serif'; c.textAlign = 'center'; c.lineWidth = 6; c.lineJoin = 'round'; c.strokeStyle = C.ink; const x = Math.max(-400, Math.min(400, b.x)); c.strokeText(b.text, x, b.y); c.fillStyle = b.col; c.fillText(b.text, x, b.y); } else circ(b.x, b.y, b.r, b.col); }
  bits = bits.filter(b => b.l > 0); c.globalAlpha = 1;
  if (v.count) { c.fillStyle = '#0a3a4288'; c.fillRect(-HALF, -HALF, 2 * HALF, 2 * HALF); c.font = '190px Shrikhand, serif'; c.textAlign = 'center'; c.lineWidth = 22; c.lineJoin = 'round'; c.strokeStyle = C.ink; c.strokeText(v.count, 0, 66); c.fillStyle = '#fff3c4'; c.fillText(v.count, 0, 66); }
}
function gauge(S, it, p) {
  p = p || it; const base = { flapjack: 'batter', fried: 'egg' }[it.kind] || it.kind, k = COOK[base];
  if (k && it.held == null && S.st.griddle && inBox(it, S.st.griddle)) it.cook < k[0] ? arc(p.x, p.y, 27, it.cook / k[0], '#fff3c4', 5, '#0005') : arc(p.x, p.y, 27, (it.cook - k[0]) / (k[1] - k[0]), '#ff5a3c', 5, '#0003');
  if (it.kind === 'kelp' && it.chop) arc(p.x, p.y, 29, it.chop / CHOPS, '#fff', 5, '#0004');
  if (it.kind === 'mug' && it.fill && !it.c.length) arc(p.x, p.y, 27, it.fill / POUR, '#fff', 5, '#0004');
  if (it.kind === 'plate' && it.syr && !it.c.includes('syrup')) arc(p.x, p.y, 40, it.syr / SHAKES, '#c96a2d', 5, '#0003');
}
function icon(ctx, cu, x, y, s) { const k = c; c = ctx; at(x, y, () => order(cu), s); c = k; }
root.Draw = { HALF, frame, react, calm, icon, resetRopes: () => { ropes = null; } };
})(typeof globalThis !== 'undefined' ? globalThis : this);

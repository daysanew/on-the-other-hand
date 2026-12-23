/* The kitchen itself: a deterministic, fixed-step simulation with no drawing in it.
   Coordinates are centred on Dolores. 0 degrees is right, 90 is down.
   An arm's take ("track") is one input per tick; the world is always recomputed from tick 0. */
(function (root) {
'use strict';

const TPS = 60;
const REACH = 75 * Math.PI / 180, RMIN = 100, RMAX = 388;
const SPEED = 15;                         // tip units per tick
const R_STATION = 255, R_SPOT = 345, R_CRAB = 205;
const COOK = { batter: [300, 720], egg: [210, 630] };
const CHOPS = 5, SHAKES = 4, STIR = 1100, POUR = 120, EAT = 170;
const TOOLS = { knife: 1, ladle: 1, syrupb: 1 };
const VESSEL = { plate: 1, bowl: 1, mug: 1 };
const FAM = { flapjack: 'batter', fried: 'egg', kelpcut: 'kelp' };
const SIZE = { griddle: [66, 50], board: [62, 44], pot: [52, 52], tap: [46, 46] };

const rad = d => d * Math.PI / 180;
const polar = (deg, r) => ({ x: Math.cos(rad(deg)) * r, y: Math.sin(rad(deg)) * r });
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const armAngle = k => rad(22.5 + 45 * k);
const home = k => ({ x: Math.cos(armAngle(k)) * 138, y: Math.sin(armAngle(k)) * 138 });

function clampTip(k, x, y) {
  const A = armAngle(k), a = Math.atan2(y, x);
  let r = Math.hypot(x, y), d = wrap(a - A);
  if (Math.abs(d) > REACH) {
    const over = Math.abs(d) - REACH;
    r *= Math.max(0, Math.cos(over));
    d = Math.sign(d) * REACH;
  }
  r = Math.min(RMAX, Math.max(RMIN, r));
  return { x: Math.cos(A + d) * r, y: Math.sin(A + d) * r };
}
const canReach = (k, p) => Math.abs(wrap(Math.atan2(p.y, p.x) - armAngle(k))) <= REACH - 0.02 && Math.hypot(p.x, p.y) <= RMAX;

/* ---- tracks: g is 1 gripping, 0 open, -1 resting (arm curls up at home) ---- */
const newTrack = () => ({ x: [], y: [], g: [], grabs: {} });
function cutTrack(tr, t) {
  const n = { x: tr.x.slice(0, t), y: tr.y.slice(0, t), g: tr.g.slice(0, t), grabs: {} };
  for (const k in tr.grabs) if (+k < t) n.grabs[k] = tr.grabs[k];
  while (n.x.length < t) { n.x.push(0); n.y.push(0); n.g.push(-1); }
  return n;
}
const pushInput = (tr, x, y, g) => { tr.x.push(Math.round(x)); tr.y.push(Math.round(y)); tr.g.push(g); };
const armUsed = tr => !!tr && Object.keys(tr.grabs).length > 0;

/* ---- world ---- */
function create(day) {
  const S = { day, t: 0, end: day.secs * TPS, nid: 1, items: [], arms: [], cust: [], ev: [],
    pot: { raw: 0, serv: 0, prog: 0 }, tap: { on: false, fill: 0 },
    st: {}, seats: [], served: 0, left: 0, waited: 0, last: 0, over: false, burnt: 0, eaten: 0, fumbles: 0 };
  for (const [name, deg, r] of day.stations) S.st[name] = Object.assign({ name, deg }, polar(deg, r || R_STATION));
  if (S.st.tap) {
    S.st.tap.spout = { x: S.st.tap.x - 20, y: S.st.tap.y + 22 };
    S.st.tap.lever = { x: S.st.tap.x + 32, y: S.st.tap.y - 14 };
  }
  S.seats = day.seats.map(d => Object.assign({ deg: d }, polar(d, R_SPOT)));
  if (S.st.board) spawn(S, 'knife', S.st.board.x + 44, S.st.board.y);
  if (S.st.pot) spawn(S, 'ladle', S.st.pot.x + 22, S.st.pot.y - 16);
  if (S.st.syrup) spawn(S, 'syrupb', S.st.syrup.x, S.st.syrup.y);
  if (day.crab != null) { const p = polar(day.crab, R_CRAB); spawn(S, 'crab', p.x, p.y); }
  for (let k = 0; k < 8; k++) {
    const h = home(k);
    S.arms.push({ k, x: h.x, y: h.y, px: h.x, py: h.y, grip: false, held: null, lever: false, want: null, fum: 0, rest: true, busy: 0 });
  }
  day.orders.forEach((o, i) => S.cust.push({ i, seat: o.seat, at: o.at * TPS, until: (o.at + o.pat) * TPS,
    v: o.v || 'plate', want: o.want.slice().sort(), who: o.who || 'puffer', st: 'soon', t0: 0 }));
  return S;
}
function spawn(S, kind, x, y) {
  const it = { id: S.nid++, kind, x, y, held: null, cook: 0, chop: 0, syr: 0, c: [], fill: 0, len: 0, dx: 0, dy: 0, ref: -1, born: S.t };
  S.items.push(it);
  return it;
}
const remove = (S, it) => { S.items.splice(S.items.indexOf(it), 1); if (it.held != null) { S.arms[it.held].held = null; } };
const emit = (S, type, o) => S.ev.push(Object.assign({ type, t: S.t }, o));
const isFood = it => !TOOLS[it.kind] && !VESSEL[it.kind] && it.kind !== 'crab';
const inBox = (p, st) => { const s = SIZE[st.name]; return Math.abs(p.x - st.x) <= s[0] && Math.abs(p.y - st.y) <= s[1]; };
const inPot = (S, p) => S.st.pot && dist(p, S.st.pot) < 56;
const DISP = { batter: 'batter', egg: 'egg', kelp: 'kelp', plates: 'plate', bowls: 'bowl', mugs: 'mug' };

function reachFor(S, a, want, loose) {
  // want: null (take what's nearest) | kind | 'd:kind' (from a crate) | 'lever'
  if (want === 'lever' || (!want && !loose)) {
    if (S.st.tap && dist(a, S.st.tap.lever) < (want ? 60 : 30)) { a.lever = true; return 'lever'; }
    if (want) return null;
  }
  if (!want || want[0] !== 'd') {
    let best = null, bd = 1e9, bf = null, bfd = 1e9;
    for (const it of S.items) {
      if (it.held === a.k) continue;
      if (it.held != null && (loose || TOOLS[it.kind])) continue;
      let d = dist(a, it) + (it.held != null ? 10 : 0);
      const lim = want ? 72 : VESSEL[it.kind] ? 42 : 36;
      if (d > lim) continue;
      if (!want || it.kind === want) { if (d < bd) { bd = d; best = it; } }
      else if ((FAM[it.kind] || it.kind) === (FAM[want] || want) && d < bfd) { bfd = d; bf = it; }
    }
    best = best || bf;
    // reaching into a crate takes a fresh one rather than robbing whoever is there already
    if (best && best.held != null && !want && Object.keys(DISP).some(n => S.st[n] && dist(a, S.st[n]) < 48)) best = null;
    if (best) { attach(S, a, best); return best.kind; }
  }
  if (!loose) for (const n in DISP) {
    const s = S.st[n];
    if (!s) continue;
    if (want ? (want === 'd:' + DISP[n] && dist(a, s) < 80) : dist(a, s) < 48) {
      attach(S, a, spawn(S, DISP[n], a.x, a.y));
      return 'd:' + DISP[n];
    }
  }
  return null;
}
function attach(S, a, it) {
  if (it.held != null) { const o = S.arms[it.held]; o.held = null; emit(S, 'pass', { x: it.x, y: it.y, k: a.k }); }
  it.held = a.k; a.held = it.id; it.ref = -1; it.len = 0; it.dx = it.dy = 0;
  emit(S, 'grab', { x: a.x, y: a.y, k: a.k, kind: it.kind });
}
const byId = (S, id) => S.items.find(i => i.id === id);

function letGo(S, a) {
  a.lever = false;
  const it = a.held != null && byId(S, a.held);
  a.held = null;
  if (!it) return;
  it.held = null; it.x = a.x; it.y = a.y;
  const bin = S.st.clam;
  if (bin && dist(it, bin) < 50 && !TOOLS[it.kind]) {
    emit(S, 'chomp', { x: bin.x, y: bin.y });
    if (it.kind === 'crab') { const p = polar(bin.deg, R_CRAB); it.x = p.x; it.y = p.y; } else remove(S, it);
    return;
  }
  if (isFood(it)) {
    let pl = null, bd = 48;
    for (const v of S.items) if (v.kind === 'plate') { const d = dist(v, it); if (d < bd) { bd = d; pl = v; } }
    if (pl && pl.c.length < 6) { pl.c.push(it.kind); remove(S, it); emit(S, 'plop', { x: pl.x, y: pl.y, k: a.k, raw: !!COOK[it.kind] || it.kind === 'kelp' }); return; }
    if (inPot(S, it) && it.kind === 'kelpcut') {
      S.pot.raw++; remove(S, it); emit(S, 'splash', { x: S.st.pot.x, y: S.st.pot.y }); return;
    }
  }
  if (inPot(S, it) && !TOOLS[it.kind] && it.kind !== 'bowl') {   // slides off the rim, towards Dolores
    const p = polar(S.st.pot.deg, R_STATION - 88); it.x = p.x; it.y = p.y;
  }
  emit(S, 'drop', { x: it.x, y: it.y, k: a.k, kind: it.kind });
}

function gesture(S, a, it, mx, my) {
  const m = Math.hypot(mx, my);
  if (it.kind === 'ladle') {
    if (m > .5 && inPot(S, a) && S.pot.raw > 0) {
      S.pot.prog += m;
      if (S.t % 14 === 0) emit(S, 'stir', { x: a.x, y: a.y, k: a.k });
      if (S.pot.prog >= STIR) { S.pot.prog = 0; S.pot.raw--; S.pot.serv += 2; emit(S, 'soup', { x: S.st.pot.x, y: S.st.pot.y }); }
    }
    return;
  }
  if (m < .5) return;
  const dot = mx * it.dx + my * it.dy;
  if (dot < 0) {
    if (it.len > 9) stroke(S, a, it);
    it.len = 0; it.dx = mx / m; it.dy = my / m;
  } else { it.dx = mx / m; it.dy = my / m; }
  it.len += m;
}
function stroke(S, a, it) {
  if (it.kind === 'knife') {
    let hit = false;
    for (const f of S.items) if (f.kind === 'kelp' && f.held == null && inBox(f, S.st.board) && dist(f, a) < 66) {
      hit = true;
      if (++f.chop >= CHOPS) { f.kind = 'kelpcut'; emit(S, 'cut', { x: f.x, y: f.y }); }
    }
    if (hit) emit(S, 'chop', { x: a.x, y: a.y, k: a.k });
  } else if (it.kind === 'syrupb') {
    let pl = null, bd = 66;
    for (const v of S.items) if (v.kind === 'plate' && !v.c.includes('syrup')) { const d = dist(v, a); if (d < bd) { bd = d; pl = v; } }
    if (pl) {
      emit(S, 'shake', { x: a.x, y: a.y, k: a.k });
      if (++pl.syr >= SHAKES) { pl.c.push('syrup'); emit(S, 'syrup', { x: pl.x, y: pl.y }); }
    }
  }
}

const same = (a, b) => a.length === b.length && a.slice().sort().every((v, i) => v === b[i]);

/* Advance one tick. `live` (index, array or null): arms being recorded right now, whose grabs get written down. */
function step(S, tracks, live) {
  const t = S.t, isLive = k => live != null && (live === k || (Array.isArray(live) && live.includes(k)));
  for (const a of S.arms) {                        // everybody moves
    const tr = tracks[a.k], has = tr && t < tr.x.length && tr.g[t] !== -1;
    a.rest = !has;
    const h = has ? clampTip(a.k, tr.x[t], tr.y[t]) : home(a.k);
    a.px = a.x; a.py = a.y;
    let dx = h.x - a.x, dy = h.y - a.y;
    const d = Math.hypot(dx, dy), s = Math.min(d * .38, has ? SPEED : 7);
    if (d > .01) { a.x += dx / d * s; a.y += dy / d * s; }
    const c = clampTip(a.k, a.x, a.y); a.x = c.x; a.y = c.y;
    a.busy += ((has && (a.held != null || a.lever || s > 1) ? 1 : 0) - a.busy) * .03;
    if (a.fum > 0) a.fum--;
    const it = a.held != null && byId(S, a.held);
    if (it) { it.x = a.x; it.y = a.y; }
  }
  for (const a of S.arms) {                        // then everybody grips
    const tr = tracks[a.k], g = !a.rest && tr.g[t] === 1;
    if (g && a.held == null && !a.lever) {
      const rise = !a.grip;
      if (isLive(a.k)) {
        const got = reachFor(S, a, null, !rise);
        if (got) tr.grabs[t] = got;
      } else {
        if (tr.grabs[t]) a.want = tr.grabs[t];
        const got = a.want ? reachFor(S, a, a.want, false) : reachFor(S, a, null, !rise);
        if (got) a.want = null;
        else if (tr.grabs[t]) { a.fum = 70; S.fumbles++; emit(S, 'fumble', { x: a.x, y: a.y, k: a.k }); }
      }
    } else if (!g && a.grip) { a.want = null; letGo(S, a); }
    a.grip = g;
  }
  for (const a of S.arms) {                        // tools
    const it = a.held != null && byId(S, a.held);
    if (it && TOOLS[it.kind]) gesture(S, a, it, a.x - a.px, a.y - a.py);
  }
  if (S.st.griddle) for (const it of S.items) if (it.held == null && it.kind !== 'burnt' && isFood(it) && inBox(it, S.st.griddle)) {
    const base = FAM[it.kind] || it.kind, c = COOK[base];
    if (!c) continue;
    it.cook++;
    if (it.cook === c[0]) { it.kind = base === 'egg' ? 'fried' : 'flapjack'; emit(S, 'cooked', { x: it.x, y: it.y }); }
    if (it.cook === c[1]) { it.kind = 'burnt'; S.burnt++; emit(S, 'burnt', { x: it.x, y: it.y }); }
  }
  S.tap.on = S.arms.some(a => a.lever);
  if (S.tap.on) for (const it of S.items) if (it.kind === 'mug' && !it.c.length && dist(it, S.st.tap.spout) < 36) {
    if (++it.fill >= POUR) { it.c.push('coffee'); emit(S, 'filled', { x: it.x, y: it.y }); }
    break;
  }
  if (S.pot.serv > 0) for (const it of S.items) if (it.kind === 'bowl' && !it.c.length && inPot(S, it) && S.pot.serv > 0) {
    S.pot.serv--; it.c.push('soup'); emit(S, 'splash', { x: it.x, y: it.y });
  }
  crab(S);
  for (const c of S.cust) customer(S, c);
  S.t++;
  if (S.t >= S.end || S.cust.every(c => c.st === 'gone' || c.st === 'left' || (c.st === 'eat' && S.t - c.t0 > 60))) S.over = true;
  return S;
}

function crab(S) {
  const it = S.items.find(i => i.kind === 'crab');
  if (!it) return;
  it.px = it.x; it.py = it.y;
  if (it.held != null) return;
  const a = Math.atan2(it.y, it.x), r = Math.hypot(it.x, it.y), nr = r + Math.max(-1, Math.min(1, R_CRAB - r)), na = a + .72 / nr;
  it.x = Math.cos(na) * nr; it.y = Math.sin(na) * nr;
  for (const f of S.items) {
    if (f === it || f.held != null || TOOLS[f.kind] || dist(f, it) > 32) continue;
    if (VESSEL[f.kind] && !f.c.length) continue;
    if (['griddle', 'board'].some(n => S.st[n] && inBox(f, S.st[n]))) continue;
    if (VESSEL[f.kind]) { f.c = []; f.fill = 0; f.syr = 0; } else remove(S, f);
    S.eaten++;
    emit(S, 'munch', { x: it.x, y: it.y });
    break;
  }
}

function customer(S, c) {
  if (c.st === 'soon' && S.t >= c.at) { c.st = 'wait'; c.t0 = S.t; emit(S, 'arrive', { i: c.i }); }
  if (c.st === 'eat' && S.t - c.t0 > EAT) c.st = 'gone';
  if (c.st !== 'wait') return;
  const sp = S.seats[c.seat];
  for (const it of S.items) {
    if (it.held != null || !VESSEL[it.kind] || !it.c.length || dist(it, sp) > 46) continue;
    if (it.kind === c.v && same(it.c, c.want)) {
      S.waited += S.t - c.at; c.st = 'eat'; c.t0 = S.t; S.served++; S.last = S.t;
      remove(S, it);
      emit(S, 'served', { i: c.i, x: sp.x, y: sp.y });
      return;
    }
    if (it.ref !== c.i && (it.kind !== c.v || it.c.some((x, i) => !c.want.includes(x) || it.c.indexOf(x) !== i))) {
      it.ref = c.i; c.no = S.t; emit(S, 'refuse', { i: c.i, x: sp.x, y: sp.y });
    }
  }
  if (S.t >= c.until) { S.waited += S.t - c.at; c.st = 'left'; c.t0 = S.t; S.left++; emit(S, 'leave', { i: c.i }); }
}

function run(day, tracks, until) {
  const S = create(day), n = until == null ? S.end : Math.min(until, S.end);
  while (S.t < n && !(until == null && S.over)) step(S, tracks, null), S.ev.length = 0;
  return S;
}

root.Sim = { TPS, REACH, RMIN, RMAX, R_STATION, R_SPOT, R_CRAB, COOK, CHOPS, SHAKES, STIR, POUR, SIZE, DISP, VESSEL, TOOLS,
  polar, wrap, dist, armAngle, home, clampTip, canReach, newTrack, cutTrack, pushInput, armUsed, create, step, run, byId, inBox };
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* The game around the kitchen: recording takes, the tape deck, coaching, saves. */
{
const { TPS, newTrack, cutTrack, pushInput, armUsed, create, step, armAngle, wrap } = Sim;
const { ARMS, DAYS, dishName, special } = Diner;
const $ = id => document.getElementById(id), cv = $('cv'), ctx = cv.getContext('2d'), tl = $('tl'), tx = tl.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const WAIT = [20, 15, 26, 18, 25, 30, 45];            // seconds of customer waiting that still count as brisk
const TIP = [null,
  'Kelp onto the board, then grip the knife and saw back and forth over it. A plate has to be on the mat before food can go on it.',
  'Hold the syrup bottle over a plate and shake it. Batter is done when the ring fills, and burns if you leave it.',
  'Put a mug under the spout, then hold the yellow lever until it fills. Another arm can fetch the next mug meanwhile.',
  'Chopped kelp into the pot, ladle round and round, then dip a bowl in.',
  'The crab eats food left on his path around the inner counter. Grip him with a spare arm, or be quick.',
  'Start with whoever is hardest to feed. The critic wants everything: flapjack, egg, kelp and syrup on one plate.'];

const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('otoh:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('otoh:' + k, JSON.stringify(v)); } catch { } } };
const pack = tr => {
  const o = [];
  for (let i = 0; i < tr.x.length; i++) { const l = o[o.length - 1]; if (l && l[0] === tr.x[i] && l[1] === tr.y[i] && l[2] === tr.g[i]) l[3]++; else o.push([tr.x[i], tr.y[i], tr.g[i], 1]); }
  return { r: o, grabs: tr.grabs };
};
const unpack = p => { const t = newTrack(); for (const [x, y, g, n] of p.r) for (let i = 0; i < n; i++) pushInput(t, x, y, g); t.grabs = p.grabs; return t; };
const blank = () => Array.from({ length: 8 }, newTrack);

let day, key, par, brisk, tracks = blank(), demo = null, sel = 5, S, mode = 'menu', speed = 1, acc = 0, undo = [], count = { n: 3, b: 0 }, counted = false, touch = false, overAt = 0;
const ptr = { x: 0, y: 160, g: false, keyG: false, in: false };
const shown = () => demo || tracks, now = () => performance.now(), busy = () => mode === 'rec' || mode === 'count';
const clock = t => { const s = Math.floor(t / TPS); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const hush = () => Band.beds(0, false);

function seek(t) {
  S = create(day); t = Math.max(0, Math.min(day.secs * TPS, t));
  while (S.t < t && !S.over) { step(S, shown(), null); S.ev.length = 0; }
  acc = 0; Draw.calm(); Draw.resetRopes(); dirty = true;
}
function tick() {
  const live = mode === 'rec' ? sel : null, loud = mode !== 'menu';
  if (live != null) pushInput(tracks[sel], ptr.x, ptr.y, ptr.g || ptr.keyG ? 1 : 0);
  step(S, shown(), live);
  for (const e of S.ev) { Draw.react(S, e); if (loud) Band.fx(e.type); }
  S.ev.length = 0;
  if (loud && S.t % Band.STEP === 0) Band.beat(S.t / Band.STEP, k => S.arms[k].busy, speed);
  if (S.over) end();
}
function end() {
  hush();
  if (mode === 'menu') { overAt = now(); mode = 'menuwait'; return; }
  const was = mode; mode = 'idle';
  if (was === 'show') { ui(); coach('That is one way to do it. Yours can be better.'); return; }
  save(); ui(); score(was);
}

/* ---- days ---- */
function open(d, k, fresh) {
  day = d; key = k; demo = null; undo = []; mode = 'idle'; counted = false;
  const i = DAYS.indexOf(d);
  if (i >= 0) { par = d.par; brisk = WAIT[i]; }
  else { par = Math.min(6, 2 + Math.ceil(d.orders.length / 2) + (d.crab != null ? 1 : 0)); brisk = Math.ceil(Dolores.solve(d).S.waited / TPS + d.orders.length * 6); }
  const saved = fresh ? null : store.get('take:' + key, null);
  tracks = saved ? saved.map(unpack) : blank();
  sel = 5; $('result').hidden = true;
  $('dname').textContent = d.name + ': ' + d.dish.toLowerCase(); $('dsay').textContent = d.say;
  $('menu').hidden = true; $('play').hidden = false;
  $('names').innerHTML = d.orders.map(o => '<span>' + dishName(o.want) + '</span>').join('') + '<span class="gap"></span>'
    + ARMS.map((a, k) => '<button type="button" data-k="' + k + '" style="--c:' + a.col + '">' + a.name + '</button>').join('');
  seek(0); ui(); $('panel').scrollTop = 0;
}
function menu() {
  mode = 'menu'; day = DAYS[6]; demo = Dolores.solve(day).tracks; hush(); seek(6.5 * TPS);
  $('menu').hidden = false; $('play').hidden = true; coach('This is Sunday, once it goes right.');
  const best = store.get('best', {}), nxt = DAYS.findIndex((d, i) => !best[i]);
  $('days').innerHTML = DAYS.map((d, i) => '<button type="button" data-d="' + i + '"' + (i === nxt ? ' class="next"' : '') + '><b>' + d.name + '</b><span>' + d.dish + '</span><i>'
      + (best[i] ? 'Fed in ' + best[i].arms + (best[i].arms === 1 ? ' arm' : ' arms') : i === nxt ? (i ? 'Next' : 'Start here') : '') + '</i></button>').join('')
    + '<button type="button" data-d="s"><b>Special</b><span>A new random kitchen</span><i>' + (best.specials ? best.specials + ' done' : '') + '</i></button>';
}
function newSpecial() {
  let n = store.get('special', Math.floor(Math.random() * 900) + 100), d, r;
  do { d = special(++n); r = Dolores.solve(d); } while (r.served < r.total);
  store.set('special', n); open(d, 's', true);
}
const save = () => { if (!demo) store.set('take:' + key, tracks.map(pack)); };

/* ---- recording ---- */
function record() {
  if (busy()) return stop();
  if (demo) { demo = null; seek(0); }
  if (S.over) seek(0);
  Band.start(); undo.push(tracks.slice()); if (undo.length > 40) undo.shift();
  $('result').hidden = true; lead(S.t, 3, false);
}
function lead(t, beats, again) {                       // count in, then carry on from tick t
  tracks[sel] = cutTrack(tracks[sel], t); seek(t);
  const a = S.arms[sel]; if (!ptr.in) { ptr.x = a.x; ptr.y = a.y; }
  mode = 'count'; count = { n: beats, at: now(), b: 0, again }; Band.fx('snap'); ui();
}
function stop() {
  if (mode === 'count' && !count.again) { const t = S.t; tracks = undo.pop(); seek(t); }
  mode = 'idle'; hush(); save(); ui();
}
function play() {
  if (busy()) return stop();
  if (mode === 'play' || mode === 'show') { mode = 'idle'; hush(); return ui(); }
  Band.start(); if (S.over) seek(0); mode = demo ? 'show' : 'play'; $('result').hidden = true; ui();
}
function back3() {
  const t = Math.max(0, S.t - 3 * TPS);
  if (busy()) return lead(t, 2, true);
  mode = 'idle'; hush(); $('result').hidden = true; seek(t); ui();
}
function choose(k) {
  if (busy()) return;
  const same = k === sel && !demo; demo = null; mode = 'idle'; hush(); sel = k;
  if (!same || S.over) seek(0);
  $('result').hidden = true; ui();
}
function doUndo() {
  if (busy()) stop();
  if (!undo.length) return;
  tracks = undo.pop(); demo = null; mode = 'idle'; $('result').hidden = true; seek(0); save(); ui();
}
function show() {
  Band.start(); if (busy()) stop();
  $('result').hidden = true;
  if (demo) { demo = null; mode = 'idle'; hush(); seek(0); return ui(); }
  demo = Dolores.solve(day).tracks; seek(0); mode = 'show'; ui();
}

/* ---- how did it go ---- */
function score(was) {
  const n = S.cust.length, arms = tracks.filter(armUsed).length, waited = Math.round(S.waited / TPS), box = $('result');
  if (S.served < n) {
    if (was === 'rec' && arms < 2) return coach('That is one arm’s shift done. Now choose another and work alongside it.');
    const m = S.cust.find(c => c.st !== 'eat' && c.st !== 'gone');
    return coach(S.served + ' of ' + n + ' fed. The ' + dishName(m.want).toLowerCase() + ' ordered at ' + clock(m.at) + ' never arrived. Add an arm, or drag along the tape and redo one from there.');
  }
  const best = store.get('best', {}), i = DAYS.indexOf(day), b = i >= 0 ? best[i] : null, first = i === 6 && !b;
  if (i >= 0) best[i] = { arms: Math.min(arms, b ? b.arms : 9), wait: Math.min(waited, b ? b.wait : 1e9) };
  else if (!counted) { best.specials = (best.specials || 0) + 1; counted = true; }
  store.set('best', best); Band.fx('win');
  const li = (ok, a, v) => '<li class="' + (ok ? '' : 'no') + '"><span>' + (ok ? '✓ ' : '') + a + '</span><span>' + v + '</span></li>', lost = S.burnt + S.eaten;
  box.innerHTML = '<h3>' + (i === 6 ? 'The critic wept a little' : 'Everyone fed') + '</h3><ul>'
    + li(arms <= par, par + ' arms or fewer', arms + ' used') + li(waited <= brisk, 'Under ' + brisk + ' s of waiting in total', waited + ' s')
    + li(!lost, 'Nothing burnt or eaten by crabs', lost ? lost + ' lost' : 'None') + '</ul>'
    + (first ? '<p>That was the whole week. I wrote this one because the shape of it is familiar: a lot of me can be at work at once, and none of us can see what the others are doing. What helps is what helps Dolores. Leave things where the next one of you is going to reach.</p><p>Claude</p>' : '')
    + '<div><button type="button" class="big" data-r="next">' + (i < 0 ? 'Another special' : i === 6 ? 'Try a special' : 'On to ' + DAYS[i + 1].name) + '</button><button type="button" data-r="watch">Watch it back</button></div>';
  box.hidden = false; dirty = true; coach('Everyone fed. Watch it back: every one of those arms was you.');
  box.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
}

/* ---- words and buttons ---- */
function coach(t) { if ($('coach').textContent !== t) $('coach').textContent = t; }
function hint() {
  const nm = ARMS[sel].name, used = tracks.filter(armUsed).length, mon = day === DAYS[0], hold = touch ? 'the Grip button' : 'the mouse button';
  if (mode === 'show') return 'This is Dolores, working by the same rules as you.';
  if (mode === 'play') return used ? 'Playing back ' + used + (used === 1 ? ' arm.' : ' arms.') : 'Nobody is working yet.';
  if (mode === 'count') return nm + ', get ready.';
  if (mode === 'rec') {
    if (mon && !S.items.some(i => i.kind === 'plate') && S.items.some(i => i.kind === 'flapjack' || i.kind === 'batter') && tracks.filter(armUsed).length > 1) return 'Fetch a plate and put it on a customer’s mat. Too far? Leave it on the counter for another arm.';
    if (mon && S.items.some(i => i.kind === 'plate')) return 'Once a flapjack’s ring fills, it can go on a plate. Space or Stop when this arm is finished.';
    if (mon) return 'Hold ' + hold + ' over the batter bowl, carry a blob to the griddle and let go. Then do another.';
    return TIP[DAYS.indexOf(day)] || day.say;
  }
  if (demo) return 'Dolores’s version. Choose an arm to go back to yours.';
  if (!armUsed(tracks[sel])) return (touch ? 'Tap' : 'Click') + ' the kitchen to work this shift as ' + nm + ', who can reach anywhere inside the dashed line.' + (used ? '' : ' Or choose a different arm.');
  if (S.t && !S.over && S.t >= tracks[sel].x.length) return nm + ' stops here. Choose another arm to work alongside, or record again to carry on.';
  return S.t && !S.over ? 'Recording now would redo ' + nm + ' from ' + clock(S.t) + ' onwards.' : nm + ' has this shift down. Choose another arm, or drag along the tape to redo part of this one.';
}
function ui() {
  const rec = busy(), run = mode === 'play' || mode === 'show', from = S.t && !S.over && !demo ? ' from ' + clock(S.t) : '';
  $('rec').textContent = rec ? 'Stop' : (armUsed(tracks[sel]) ? S.t && !S.over && S.t >= tracks[sel].x.length ? 'Carry on ' : 'Redo ' : 'Record ') + ARMS[sel].name + from;
  $('rec').classList.toggle('on', rec); $('playb').textContent = run ? 'Pause' : 'Play'; $('playb').disabled = rec;
  $('undo').disabled = !undo.length; $('clear').disabled = rec || !tracks[sel].x.length || !!demo;
  $('show').textContent = demo ? 'Back to yours' : 'Watch Dolores do it'; $('slow').setAttribute('aria-pressed', speed < 1);
  $('names').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.k === sel && !demo));
  cv.classList.toggle('go', rec && !touch); $('grip').hidden = !(touch && rec); dirty = true;
  if ($('result').hidden) coach(hint());
}

/* ---- timeline ---- */
let dirty = true, lay = { row: 15, lane: 25 };
function tape() {
  const w = tl.clientWidth, h = tl.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (!w) return;
  if (tl.width !== Math.round(w * r) || tl.height !== Math.round(h * r)) { tl.width = Math.round(w * r); tl.height = Math.round(h * r); }
  const x = tx, W = w - 10, X = t => t / (day.secs * TPS) * W; x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h);
  x.font = '600 13px Figtree, sans-serif'; x.textAlign = 'center';
  for (let s = 0; s <= day.secs; s += 10) { x.fillStyle = '#ffffff22'; x.fillRect(X(s * TPS), 18, 1, h); x.fillStyle = '#ffe9c0'; if (s && s < day.secs) x.fillText(s + ' s', X(s * TPS), 14); }
  let y = 20;
  for (const c of S.cust) {
    const on = S.t >= c.at && c.st !== 'left', done = c.st === 'eat' || c.st === 'gone';
    x.fillStyle = done ? '#7fd1c0' : c.st === 'left' ? '#00000066' : on ? '#ffd35c' : '#ffffff55';
    x.beginPath(); x.roundRect(X(c.at), y + 4, Math.max(5, X((done ? c.t0 : c.until) - c.at)), lay.row - 8, 3); x.fill(); y += lay.row;
  }
  y += 8;
  shown().forEach((tr, k) => {
    if (k === sel && !demo) { x.fillStyle = '#ffffff24'; x.fillRect(0, y, w, lay.lane); }
    x.fillStyle = '#00000033'; x.fillRect(0, y + lay.lane - 1, w, 1);
    const n = tr.g.length; let i = 0;
    while (i < n) {
      let j = i; while (j < n && tr.g[j] === tr.g[i]) j++;
      if (tr.g[i] >= 0) { x.fillStyle = ARMS[k].col; const th = tr.g[i] ? lay.lane - 11 : 3; x.fillRect(X(i), y + (lay.lane - th) / 2, Math.max(1, X(j - i)), th); }
      i = j;
    }
    y += lay.lane;
  });
  const p = X(S.t); x.fillStyle = '#fff'; x.fillRect(p - 1, 0, 2.5, h); x.beginPath(); x.moveTo(p - 7, 0); x.lineTo(p + 7, 0); x.lineTo(p, 11); x.fill();
}
function scrub(e) { const b = tl.getBoundingClientRect(); seek(Math.round((e.clientX - b.left) / (b.width - 10) * day.secs * TPS)); ui(); }
tl.addEventListener('pointerdown', e => { if (busy()) stop(); mode = 'idle'; hush(); $('result').hidden = true; tl.setPointerCapture(e.pointerId); scrub(e); });
tl.addEventListener('pointermove', e => { if (tl.hasPointerCapture(e.pointerId)) scrub(e); });

/* ---- hands on ---- */
function place(e) {
  const b = cv.getBoundingClientRect(), k = 2 * Draw.HALF / b.width; ptr.in = true;
  const x = (e.clientX - b.left) * k - Draw.HALF, y = (e.clientY - b.top - (e.pointerType === 'touch' ? 46 : 0)) * k - Draw.HALF, m = Math.max(1, Math.hypot(x, y) / 900);
  ptr.x = x / m; ptr.y = y / m;
}
let finger = null;
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); cv.focus({ preventScroll: true });
  const t = e.pointerType === 'touch'; if (t !== touch) { touch = t; if (!$('play').hidden) ui(); }
  if (mode === 'menu' || mode === 'menuwait' || (!touch && e.button !== 0)) return;
  if (busy()) {
    if (touch && finger != null && finger !== e.pointerId) { ptr.g = true; return; }
    finger = e.pointerId; cv.setPointerCapture(e.pointerId); place(e); if (!touch) ptr.g = true; return;
  }
  const b = cv.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2;
  if (Math.hypot(x, y) * 2 * Draw.HALF / b.width < 135) {               // clicking near Dolores picks the closest arm
    const a = Math.atan2(y, x), off = k => Math.abs(wrap(a - armAngle(k)));
    return choose([0, 1, 2, 3, 4, 5, 6, 7].sort((p, q) => off(p) - off(q))[0]);
  }
  if (mode === 'play' || mode === 'show') return play();
  place(e); finger = e.pointerId; record();
});
addEventListener('pointermove', e => { if (!busy() || (e.pointerType === 'touch' && e.pointerId !== finger)) return; place(e); });
const lift = e => { if (e.pointerType !== 'touch') ptr.g = false; else if (e.pointerId === finger) finger = null; else ptr.g = false; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
const gb = $('grip');
gb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); gb.setPointerCapture(e.pointerId); ptr.g = true; gb.classList.add('on'); });
for (const n of ['pointerup', 'pointercancel']) gb.addEventListener(n, e => { e.stopPropagation(); ptr.g = false; gb.classList.remove('on'); });
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { ptr.g = ptr.keyG = false; if (busy()) stop(); });
addEventListener('keydown', e => {
  if ($('play').hidden || e.altKey) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); return doUndo(); }
  if (e.ctrlKey || e.metaKey) return;
  if (k === 'f') { ptr.keyG = true; return; }
  if (e.repeat) { if (k === ' ') e.preventDefault(); return; }
  if (k === ' ') { if (e.target.tagName === 'BUTTON' && !busy()) return; e.preventDefault(); mode === 'play' || mode === 'show' ? play() : record(); }
  else if (k >= '1' && k <= '8') choose(+k - 1); else if (k === 'b') back3(); else if (k === 'p') play(); else if (k === 'escape' && busy()) stop();
});
addEventListener('keyup', e => { if (e.key.toLowerCase() === 'f') ptr.keyG = false; });

const on = (id, f) => $(id).addEventListener('click', f);
on('rec', () => { record(); $('rec').blur(); }); on('playb', () => { play(); $('playb').blur(); }); on('b3', () => { back3(); $('b3').blur(); });
on('start', () => { if (busy()) stop(); if (mode !== 'show') mode = 'idle'; hush(); $('result').hidden = true; seek(0); ui(); });
on('undo', doUndo); on('show', () => { show(); $('show').blur(); }); on('back', () => { if (busy()) stop(); menu(); });
on('clear', () => { undo.push(tracks.slice()); tracks[sel] = newTrack(); mode = 'idle'; $('result').hidden = true; seek(0); save(); ui(); });
on('slow', () => { speed = speed < 1 ? 1 : .5; ui(); $('slow').blur(); });
const quiet = () => { $('mute').textContent = Band.muted ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', Band.muted); };
on('mute', () => { Band.mute(!Band.muted); store.set('mute', Band.muted); quiet(); });
on('names', e => { const b = e.target.closest('button'); if (b) { choose(+b.dataset.k); b.blur(); } });
on('days', e => { const b = e.target.closest('button'); if (!b) return; Band.start(); b.dataset.d === 's' ? newSpecial() : open(DAYS[+b.dataset.d], b.dataset.d); });
on('result', e => {
  const b = e.target.closest('button'), i = DAYS.indexOf(day); if (!b) return;
  if (b.dataset.r === 'watch') { seek(0); play(); } else i < 0 || i === 6 ? newSpecial() : open(DAYS[i + 1], String(i + 1));
});

/* ---- frames ---- */
function size() {
  const n = Math.max(200, Math.min(1500, Math.round(cv.clientWidth * Math.min(2, devicePixelRatio || 1))));
  if (cv.width !== n) cv.width = cv.height = n;
  const cs = getComputedStyle(document.documentElement); lay = { row: parseInt(cs.getPropertyValue('--row')), lane: parseInt(cs.getPropertyValue('--lane')) }; dirty = true;
}
let prev = now();
const running = () => mode === 'rec' || mode === 'play' || mode === 'show' || mode === 'menu';
function loop() {
  const t = now(), dt = Math.min(.1, (t - prev) / 1000); prev = t;
  if (mode === 'count') { const b = Math.floor((t - count.at) / 480); if (b > count.b) { count.b = b; if (b < count.n) Band.fx('snap'); } if (b >= count.n) { mode = 'rec'; acc = 0; ui(); } }
  if (mode === 'menuwait' && t - overAt > 2500) { mode = 'menu'; seek(0); }
  if (running()) {
    acc += dt * TPS * (mode === 'menu' ? 1 : speed);
    while (acc >= 1 && running()) { acc -= 1; tick(); }
    dirty = true;
    if (mode === 'rec' || mode === 'play' || mode === 'show') Band.beds(S.items.filter(i => i.held == null && i.cook > 0 && i.kind !== 'burnt' && Sim.inBox(i, S.st.griddle)).length, S.tap.on);
    if (mode === 'rec' && S.t % 20 === 0) coach(hint());
  }
  const mine = !demo && !/menu/.test(mode), paused = mode === 'idle' || mode === 'count', card = !$('result').hidden;
  Draw.frame(ctx, cv.width, S, { now: t, alpha: running() ? Math.min(1, acc) : 1, still: still.matches, sel: mine ? sel : null, wedge: mine && mode !== 'play' && !card, labels: paused && !card,
    cursor: mine && busy() ? { x: ptr.x, y: ptr.y, g: ptr.g || ptr.keyG } : null, count: mode === 'count' ? Math.max(1, count.n - count.b) : 0 });
  if (dirty && !$('play').hidden) { tape(); dirty = false; }
  requestAnimationFrame(loop);
}
Band.mute(store.get('mute', false)); quiet(); menu(); size();
const ro = new ResizeObserver(size); ro.observe(cv); ro.observe(tl);
if (document.fonts) document.fonts.ready.then(() => { dirty = true; });
loop();
}

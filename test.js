/* node test.js        rules + every level solvable + takes replay exactly
   node test.js par    also search for the fewest arms Dolores needs each day */
require('./sim.js'); require('./days.js'); require('./dolores.js');
const assert = require('assert');
const { Sim, Diner, Dolores } = globalThis;
const day = o => Object.assign({ secs: 20, stations: [], seats: [], orders: [{ at: 15, pat: 4, seat: 0, want: ['flapjack'] }] }, o, { seats: o.seats || [0] });
const tracks = () => Array.from({ length: 8 }, Sim.newTrack);
let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name); };
const put = (tr, p, g, ticks) => { for (let i = 0; i < ticks; i++) Sim.pushInput(tr, p.x, p.y, g); };
const play = (d, tr, live, ticks) => { const S = Sim.create(d); const ev = []; while (S.t < ticks) { Sim.step(S, tr, live); ev.push(...S.ev); S.ev.length = 0; } return { S, ev }; };
const hash = S => JSON.stringify([S.t, S.served, S.last, S.items.map(i => [i.kind, i.x.toFixed(3), i.y.toFixed(3), i.c])]);

const D = day({ stations: [['batter', 20], ['griddle', 60]] });
const crate = Sim.polar(20, 255), grid = Sim.polar(60, 255);
test('batter cooks, then burns', () => {
  const tr = tracks(); put(tr[0], crate, 0, 60); put(tr[0], crate, 1, 4); put(tr[0], grid, 1, 60); put(tr[0], grid, 0, 10);
  assert.equal(play(D, tr, 0, 300).S.items[0].kind, 'batter');
  assert.equal(play(D, tr, null, 500).S.items[0].kind, 'flapjack');
  assert.equal(play(D, tr, null, 1000).S.items[0].kind, 'burnt');
});
test('an arm stays inside its reach', () => {
  for (let k = 0; k < 8; k++) for (let a = 0; a < 360; a += 7) { const p = Sim.polar(a, 500), c = Sim.clampTip(k, p.x, p.y); assert(Math.abs(Sim.wrap(Math.atan2(c.y, c.x) - Sim.armAngle(k))) <= Sim.REACH + 1e-6); assert(Math.hypot(c.x, c.y) <= Sim.RMAX + 1e-6); }
});
test('a replayed arm fumbles when its prop is gone, and copes when it is late', () => {
  const plates = day({ stations: [['plates', 20]] }), mid = Sim.polar(45, 200), tr = tracks();
  put(tr[0], crate, 0, 60); put(tr[0], crate, 1, 4); put(tr[0], mid, 1, 40); put(tr[0], mid, 0, 5);
  put(tr[1], mid, 0, 130); put(tr[1], mid, 1, 200);
  assert.equal(play(plates, tr, [0, 1], 300).S.items[0].held, 1);
  const gone = tracks(); gone[1] = tr[1];
  assert(play(plates, gone, null, 300).ev.some(e => e.type === 'fumble'));
  const late = tracks(); late[1] = tr[1]; put(late[0], crate, 0, 120); put(late[0], crate, 1, 4); put(late[0], mid, 1, 60); put(late[0], mid, 0, 5);
  assert.equal(play(plates, late, 0, 320).S.items[0].held, 1);
});
test('miming first works: a closed grip catches what arrives', () => {
  const plates = day({ stations: [['plates', 20]] }), mid = Sim.polar(45, 200), tr = tracks();
  put(tr[1], mid, 0, 30); put(tr[1], mid, 1, 250); play(plates, tr, 1, 280);
  put(tr[0], crate, 0, 60); put(tr[0], crate, 1, 4); put(tr[0], mid, 1, 50); put(tr[0], mid, 0, 5);
  assert.equal(play(plates, tr, 0, 200).S.items[0].held, 1);
});
test('the crab eats what is left in its path, but not while held', () => {
  const d = day({ stations: [['batter', 20]], crab: 0 }), lane = Sim.polar(45, 205), tr = tracks();
  put(tr[0], crate, 0, 60); put(tr[0], crate, 1, 4); put(tr[0], lane, 1, 40); put(tr[0], lane, 0, 5);
  assert.equal(play(d, tr, 0, 900).S.eaten, 1);
});
for (const d of Diner.DAYS) test(d.name + ' can be done, and replays identically', () => {
  const r = Dolores.solve(d);
  assert.equal(r.served, r.total, d.name + ': ' + r.served + '/' + r.total);
  const again = Sim.run(d, r.tracks);
  assert.equal(hash(again), hash(r.S)); assert.equal(again.fumbles, 0);
  console.log('      last plate ' + r.last.toFixed(1) + 's of ' + d.secs + ', arms ' + r.tracks.filter(Sim.armUsed).length + ', burnt ' + r.burnt);
});
test('blue plate specials: most seeds are solvable', () => {
  let ok = 0; const N = 200, t0 = Date.now(), bad = [];
  for (let s = 1; s <= N; s++) { const r = Dolores.solve(Diner.special(s)); if (r.served === r.total) ok++; else bad.push(s + ':' + r.served + '/' + r.total); }
  console.log('      ' + ok + '/' + N + ' in ' + (Date.now() - t0) + 'ms  ' + bad.slice(0, 12).join(' '));
  assert(ok / N > .8);
});
if (process.argv[2] === 'par') for (const d of Diner.DAYS) {
  let best = null;
  for (let c = 1; c <= 8 && !best; c++) for (let m = 1; m < 256; m++) {
    const set = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => m >> i & 1);
    if (set.length !== c) continue;
    const r = Dolores.solve(d, set);
    if (r.served === r.total && (!best || r.last < best.last)) best = { set, last: r.last };
  }
  let quick = 1e9; for (let m = 1; m < 256; m++) { const r = Dolores.solve(d, [0, 1, 2, 3, 4, 5, 6, 7].filter(i => m >> i & 1)); if (r.served === r.total) quick = Math.min(quick, r.last); }
  console.log(d.name, JSON.stringify(best), 'quickest', quick.toFixed(1));
}
console.log(n + ' passed');

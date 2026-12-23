/* Dolores's own way of doing it: a greedy dispatcher that works any kitchen with any set of arms.
   It plays by exactly the player's rules (one tip target and one grip per arm per tick) and hands back ordinary takes.
   Used for the title screen, for "Watch Dolores do it", and to prove every level can be done. */
(function (root) {
'use strict';
const { polar, dist, wrap, armAngle, canReach, newTrack, pushInput, create, step, byId, TPS, REACH, R_CRAB } = root.Sim;

function solve(day, allowed) {
  allowed = allowed || [0, 1, 2, 3, 4, 5, 6, 7];
  const S = create(day), tracks = Array.from({ length: 8 }, newTrack), jobs = [], locks = {};
  const arm = S.arms.map(a => ({ k: a.k, ops: null, i: 0, n: 0, tx: a.x, ty: a.y, g: 0, job: null }));
  const st = S.st, slots = [];
  if (st.griddle) for (const y of [-22, 22]) for (const x of [-40, 0, 40]) slots.push({ x: st.griddle.x + x, y: st.griddle.y + y, by: null });

  /* A chain is a list of stages. Each stage: ready(), then start(arm) -> ops, or null if no arm can. */
  const items = {};
  const it = key => items[key] && byId(S, items[key]);
  const chain = (order, ...stages) => { const j = { order, stages: stages.flat(), i: 0, busy: false }; jobs.push(j); return j; };

  const off = (k, p) => Math.abs(wrap(Math.atan2(p.y, p.x) - armAngle(k)));
  let crew = allowed;                                  // everyone not tied up for the whole shift
  if (day.crab != null) {                              // somebody has to hold him
    const p = polar(day.crab, R_CRAB), a = arm.filter(a => allowed.includes(a.k)).sort((a, b) => off(a.k, p) - off(b.k, p))[0];
    const cr = S.items.find(i => i.kind === 'crab'), h = polar(22.5 + 45 * a.k, 165); items.crab = cr.id;
    a.ops = [['chase', 'crab'], ['grip', 'crab'], ['go', h.x, h.y], ['until', () => false]]; a.i = 0;
    crew = crew.filter(k => k !== a.k);
  }


  const free = p => arm.filter(a => !a.ops && crew.includes(a.k) && canReach(a.k, p));

  // hops from an arm to a point, counting hand-overs
  function hops(k, p) {
    let seen = new Set([k]), front = [k], n = 0;
    while (front.length) {
      if (front.some(a => canReach(a, p))) return n;
      const next = [];
      for (const a of front) for (const b of crew) if (!seen.has(b) && Math.abs(wrap(armAngle(a) - armAngle(b))) < 2 * REACH - .2) { seen.add(b); next.push(b); }
      front = next; n++;
    }
    return 99;
  }
  const drops = [];
  /* move an item (or a fresh one from a crate) to a place, via the counter if nobody spans the distance */
  function move(key, from, to, opt) {
    opt = opt || {};
    const stage = { opt, ready: () => (!opt.when || opt.when()),
      start(j) {
        const src = typeof from === 'function' ? from() : from, dst = typeof to === 'function' ? to() : to;
        if (!src || !dst) return null;
        const cand = free(src);
        if (!cand.length) return null;
        const direct = cand.filter(a => canReach(a.k, dst)).sort((a, b) => off(a.k, src) + off(a.k, dst) - off(b.k, src) - off(b.k, dst))[0];
        const lay = d => [['go', src.x, src.y, opt.crate ? null : key], ['grip', key, opt.crate], ['go', d.x, d.y], ['drop', key]];
        if (direct) return { a: direct, ops: lay(dst) };
        if (crew.some(k => canReach(k, src) && canReach(k, dst))) return null;       // somebody can, they are just busy
        const best = cand.map(a => ({ a, h: hops(a.k, dst) })).sort((p, q) => p.h - q.h || off(p.a.k, src) - off(q.a.k, src))[0];
        if (best.h > 8) return null;
        const nxt = crew.filter(b => b !== best.a.k && hops(b, dst) < best.h && Math.abs(wrap(armAngle(best.a.k) - armAngle(b))) < 2 * REACH - .2)[0];
        if (nxt == null) return null;
        // put it down somewhere both can get at, clear of everything else in transit
        const A = armAngle(best.a.k), gap = wrap(armAngle(nxt) - A), mid = A + gap / 2, room = Math.min(.45, REACH - Math.abs(gap) / 2 - .05);
        let p = null, far = -1;
        for (const r of [165, 220]) for (const u of [0, -1, 1, -.4, .4]) {
          const q = { x: Math.cos(mid + u * room) * r, y: Math.sin(mid + u * room) * r };
          const d = Math.min(60, ...S.items.filter(i => i.held == null).map(i => dist(i, q)), ...drops.filter(e => e.a.ops).map(e => dist(e.q, q)));
          if (d > far) { far = d; p = q; }
        }
        drops.push({ a: best.a, q: p }); if (drops.length > 12) drops.shift();
        j.stages.splice(j.i + 1, 0, move(key, () => it(key), to, { when: opt.after, after: opt.after }));
        return { a: best.a, ops: lay(p) };
      } };
    return stage;
  }
  function tool(kind, place, work, opt) {              // pick a tool up, do something with it, put it back down
    return { opt: opt || {}, ready: () => !opt || !opt.when || opt.when(), start() {
      const t = S.items.find(i => i.kind === kind), p = place();
      if (!t || t.held != null || !p) return null;
      const a = free(t).filter(a => canReach(a.k, p) ).sort((a, b) => off(a.k, p) - off(b.k, p))[0];
      if (!a) return null;
      const back = kind === 'syrupb' ? { x: t.x, y: t.y } : { x: t.x, y: t.y };
      items['tool' + kind] = t.id;
      return { a, ops: [['go', t.x, t.y], ['grip', 'tool' + kind], ['go', p.x, p.y], ['work', work, p], ['go', back.x, back.y], ['drop']] };
    } };
  }
  const lock = (name, stages) => { stages[0].lock = name; stages[stages.length - 1].unlock = name; return stages; };

  day.orders.forEach((o, n) => {
    const spot = S.seats[o.seat], c = S.cust[n];
    const prev = S.cust.filter(p => p.seat === o.seat && p.at < c.at);
    const clear = () => prev.every(p => p.st !== 'soon' && p.st !== 'wait');
    const V = 'v' + n, plated = () => { const v = it(V); return v && v.held == null && dist(v, spot) < 20; };
    const K = s => s + n;
    const chopped = key => lock('board', [
      move(key, st.kelp, () => ({ x: st.board.x - 12, y: st.board.y }), { crate: 'kelp', when: clear }),
      tool('knife', () => st.board, () => !S.items.some(i => i.kind === 'kelp' && i.held == null && root.Sim.inBox(i, st.board))),
    ]);
    if (o.want[0] === 'coffee') {
      chain(n, lock('tap', [
        move(V, st.mugs, () => st.tap.spout, { crate: 'mug', when: clear }),
        { opt: {}, ready: () => true, start() {
          const l = st.tap.lever, a = free(l)[0];
          return a && { a, ops: [['go', l.x, l.y], ['lever'], ['until', () => it(V) && it(V).c.length], ['open']] };
        } },
        move(V, () => it(V), spot)]));
    } else if (o.want[0] === 'soup') {
      const k = day.orders.slice(0, n).filter(p => p.want[0] === 'soup').length;
      if (k % 2 === 0) { const ch = chopped(K('k')); chain(n, ch.concat([
        Object.assign(move(K('k'), () => it(K('k')), () => st.pot), { }),
        tool('ladle', () => st.pot, () => S.pot.raw === 0)])); }
      const from = () => S.pot.serv > 0;
      chain(n, [move(V, st.bowls, () => st.pot, { crate: 'bowl', when: () => clear() && from() }),
        move(V, () => it(V), spot, { when: () => it(V) && it(V).c.length })]);
    } else {
      chain(n, [move(V, st.plates, spot, { crate: 'plate', when: clear })]);
      for (const w of o.want) {
        if (w === 'flapjack' || w === 'fried') {
          const key = K(w), kind = w === 'fried' ? 'egg' : 'batter';
          let slot;
          chain(n, [
            Object.assign(move(key, st[kind], () => slot || (slot = slots.find(s => !s.by)) && (slot.by = key, slot), { crate: kind, when: () => clear() && (slot || slots.some(s => !s.by)) }), {}),
            move(key, () => it(key), spot, { when: () => it(key) && it(key).kind === w && plated(), after: plated, hot: true, done: () => { if (slot) slot.by = null; } })]);
        } else if (w === 'kelpcut') {
          const ch = chopped(K('k')); delete ch[1].unlock;
          const last = move(K('k'), () => it(K('k')), spot, { when: plated, after: plated }); last.unlock = 'board';
          chain(n, ch.concat([last]));
        } else if (w === 'syrup') {
          const others = o.want.filter(x => x !== 'syrup').length, ready = () => plated() && it(V).c.length >= others;
          const near = polar(day.seats[o.seat] - 13, 300), bottle = () => S.items.find(i => i.kind === 'syrupb');
          const fetch = move('bottle', () => bottle(), near, { when: ready }), go = fetch.start;
          items.bottle = bottle().id;
          fetch.start = j => { const b = bottle(); return crew.some(k => canReach(k, b) && canReach(k, spot)) ? 'skip' : go(j); };
          chain(n, lock('syrup', [fetch, tool('syrupb', () => spot, () => c.st === 'eat' || (it(V) ? it(V).c.includes('syrup') : true))]));
        }
      }
    }
  });
  const finish = (a, ok) => {
    const j = a.job; a.ops = null; a.job = null; a.g = 0;
    if (!j) return;
    j.busy = false;
    if (ok) { const s = j.stages[j.i]; if (s.opt.done) s.opt.done(); if (s.unlock) delete locks[s.unlock]; j.i++; } else j.fail = (j.fail || 0) + 1;
  };
  function drive(a) {
    const op = a.ops[a.i], me = S.arms[a.k], at = (x, y) => Math.hypot(me.x - x, me.y - y) < 5, next = () => { a.i++; a.n = 0; if (a.i >= a.ops.length) finish(a, true); };
    a.n++;
    if (op[0] === 'go') { let x = op[1], y = op[2]; const i = op[3] && it(op[3]); if (i) { x = i.x; y = i.y; } a.tx = x; a.ty = y; if (at(x, y) || a.n > 200) next(); }
    else if (op[0] === 'chase') { const c = it(op[1]); a.tx = c.x; a.ty = c.y; if (dist(me, c) < 14) next(); }
    else if (op[0] === 'grip') {
      a.g = 1;
      if (a.n > 2) { if (me.held == null) return finish(a, false); if (op[2]) items[op[1]] = me.held; else if (items[op[1]] !== me.held) return finish(a, false); next(); }
    }
    else if (op[0] === 'lever') { a.g = 1; if (a.n > 2) { if (!me.lever) return finish(a, false); next(); } }
    else if (op[0] === 'until') { if (op[1]()) next(); }
    else if (op[0] === 'drop' || op[0] === 'open') { a.g = 0; if (a.n > 2) next(); }
    else if (op[0] === 'work') {
      const p = op[2], q = S.t * .36, pot = p === st.pot;
      a.tx = p.x + (pot ? Math.cos(q) * 32 : 0); a.ty = p.y + (pot ? Math.sin(q) * 32 : Math.sin(q * 1.2) * 34);
      if (op[1]()) next();
    }
  }
  while (!S.over) {
    const open = jobs.filter(j => !j.busy && j.i < j.stages.length)
      .sort((p, q) => (q.stages[q.i].opt.hot ? 1 : 0) - (p.stages[p.i].opt.hot ? 1 : 0) || (q.i > 0) - (p.i > 0) || S.cust[p.order].until - S.cust[q.order].until);
    for (const j of open) {
      const s = j.stages[j.i];
      if (s.lock && locks[s.lock] && locks[s.lock] !== j) continue;
      if (!s.ready()) continue;
      const r = s.start(j);
      if (r === 'skip') { if (s.lock) locks[s.lock] = j; j.i++; continue; }
      if (!r) continue;
      if (s.lock) locks[s.lock] = j;
      r.a.ops = r.ops; r.a.i = 0; r.a.n = 0; r.a.job = j; j.busy = true;
    }
    for (const a of arm) {
      if (a.ops) drive(a);
      if (a.ops || S.arms[a.k].grip) pushInput(tracks[a.k], a.tx, a.ty, a.g); else pushInput(tracks[a.k], 0, 0, -1);
    }
    step(S, tracks, allowed); S.ev.length = 0;
  }
  return { tracks, served: S.served, total: S.cust.length, last: S.last / TPS, burnt: S.burnt, S };
}
root.Dolores = { solve };
})(typeof globalThis !== 'undefined' ? globalThis : this);

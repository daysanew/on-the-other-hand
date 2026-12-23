/* The week at Dolores's, plus the generator for the blue plate special. */
(function (root) {
'use strict';

const ARMS = [
  { name: 'Lefty',          plays: 'bass',       col: '#f2b632' },
  { name: 'Also Lefty',     plays: 'brushes',    col: '#7fd1c0' },
  { name: 'Gary',           plays: 'vibraphone', col: '#f7f0dc' },
  { name: 'The Good One',   plays: 'clarinet',   col: '#ff9db0' },
  { name: 'Overtime',       plays: 'congas',     col: '#9ec84f' },
  { name: 'Temp',           plays: 'piano',      col: '#6fb3e8' },
  { name: 'Hold This',      plays: 'trumpet',    col: '#c79bea' },
  { name: 'Not You, Gary',  plays: 'whistling',  col: '#ff8a3c' },
];

const DISH = {
  'flapjack': 'Flapjack', 'flapjack+syrup': 'Flapjack with syrup', 'kelpcut': 'Kelp salad', 'fried': 'Fried egg',
  'fried+kelpcut': 'Eggs overboard', 'flapjack+fried': 'Egg on a jack', 'flapjack+fried+syrup': 'Sweet egg on a jack',
  'flapjack+fried+kelpcut': 'The full reef', 'flapjack+fried+kelpcut+syrup': 'The everything',
  'coffee': 'Coffee', 'soup': 'Kelp soup', 'flapjack+kelpcut': 'Green jack',
};
const dishName = want => DISH[want.slice().sort().join('+')] || want.join(', ');

const J = ['flapjack'], JS = ['flapjack', 'syrup'], K = ['kelpcut'], E = ['fried'], EK = ['fried', 'kelpcut'];
const o = (at, pat, seat, want, who, v) => ({ at, pat, seat, want, who, v });

const DAYS = [
  { name: 'Monday', dish: 'Flapjacks', secs: 45,
    say: 'Eight arms, and Dolores can only think about one of them at a time. So she does Monday once per arm.',
    stations: [['batter', 205], ['griddle', 270], ['plates', 330]], seats: [285, 100],
    orders: [o(1, 34, 0, J, 'puffer'), o(4, 39, 1, J, 'turtle')], par: 2 },
  { name: 'Tuesday', dish: 'Kelp, chopped', secs: 45,
    say: 'Kelp has to be cut. Pick up the knife and saw back and forth. Do put the knife down again.',
    stations: [['kelp', 150], ['board', 90], ['plates', 30], ['clam', 230]], seats: [60, 190, 300],
    orders: [o(1, 30, 0, K, 'seal'), o(5, 34, 1, K, 'puffer'), o(9, 35, 2, K, 'eel')], par: 2 },
  { name: 'Wednesday', dish: 'Syrup', secs: 50,
    say: 'The syrup only comes out if you shake it. There is one bottle and everyone wants it.',
    stations: [['batter', 180], ['griddle', 225], ['plates', 270], ['syrup', 0], ['clam', 90]], seats: [250, 320, 45, 135],
    orders: [o(1, 32, 0, JS, 'turtle'), o(4, 34, 1, J, 'blob'), o(8, 36, 2, JS, 'puffer'), o(14, 35, 3, JS, 'eel')], par: 3 },
  { name: 'Thursday', dish: 'Eggs and coffee', secs: 50,
    say: 'The coffee lever springs back, so somebody has to stand there holding it. Somebody is you.',
    stations: [['egg', 200], ['griddle', 245], ['plates', 290], ['mugs', 25], ['tap', 65], ['clam', 140]], seats: [265, 325, 90, 170],
    orders: [o(1, 26, 2, ['coffee'], 'blob', 'mug'), o(2, 30, 0, E, 'seal'), o(6, 32, 3, E, 'turtle'), o(10, 30, 1, ['coffee'], 'eel', 'mug'), o(30, 19, 2, ['coffee'], 'puffer', 'mug')], par: 3 },
  { name: 'Friday', dish: 'Soup', secs: 60,
    say: 'Chopped kelp in the pot, then stir until your past self is dizzy. One batch fills two bowls.',
    stations: [['kelp', 165], ['board', 210], ['pot', 270], ['bowls', 320], ['plates', 15], ['clam', 90]], seats: [240, 300, 45, 130],
    orders: [o(2, 36, 0, ['soup'], 'turtle', 'bowl'), o(5, 38, 1, ['soup'], 'seal', 'bowl'), o(8, 40, 2, K, 'blob'), o(12, 46, 3, ['soup'], 'eel', 'bowl')], par: 3 },
  { name: 'Saturday', dish: 'The crab', secs: 60, crab: 35,
    say: 'A crab has got onto the counter and eats whatever you set down in his path. He can be picked up. He would rather not be.',
    stations: [['egg', 180], ['griddle', 225], ['batter', 270], ['plates', 315], ['kelp', 0], ['board', 45], ['syrup', 90], ['clam', 135]],
    seats: [200, 250, 340, 70, 112],
    orders: [o(2, 32, 0, J, 'puffer'), o(4, 38, 2, K, 'seal'), o(8, 40, 3, E, 'turtle'), o(12, 42, 4, JS, 'blob'), o(18, 40, 1, EK, 'eel')], par: 5 },
  { name: 'Sunday', dish: 'Everybody at once', secs: 75, crab: 100,
    say: 'All the regulars, and a critic. It can take every arm she has. It might be the best morning of her life.',
    stations: [['batter', 180], ['griddle', 215], ['egg', 250], ['plates', 285], ['syrup', 315], ['kelp', 345], ['board', 20], ['bowls', 55], ['pot', 90], ['mugs', 120], ['tap', 152]],
    seats: [195, 235, 270, 325, 5, 70, 110],
    orders: [o(1, 28, 6, ['coffee'], 'seal', 'mug'), o(2, 40, 1, J, 'puffer'), o(4, 44, 4, K, 'turtle'), o(8, 46, 2, JS, 'eel'),
      o(12, 50, 5, ['soup'], 'turtle', 'bowl'), o(16, 50, 0, E, 'puffer'), o(20, 52, 3, ['flapjack', 'fried', 'kelpcut', 'syrup'], 'blob'), o(34, 40, 6, ['coffee'], 'seal', 'mug')], par: 6 },
];

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function special(seed) {
  const r = rng(seed * 7919 + 13), pick = a => a[Math.floor(r() * a.length)];
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const soup = r() < .6, coffee = r() < .7, off = Math.floor(r() * 30), kelp = soup || r() < .7;
  const big = ['griddle'], small = ['batter', 'egg', 'plates', 'syrup', 'clam'];
  if (kelp) { big.push('board'); small.push('kelp'); }
  if (soup) { big.push('pot'); small.push('bowls'); }
  if (coffee) { big.push('tap'); small.push('mugs'); }
  while (big.length < 4) big.push(null);
  while (small.length < 8) small.push(null);
  shuffle(big); shuffle(small);
  const stations = [];
  for (let i = 0; i < 12; i++) { const n = i % 3 === 0 ? big[i / 3] : small[i - 1 - Math.floor(i / 3)]; if (n) stations.push([n, (off + i * 30) % 360]); }
  const so = Math.floor(r() * 60), n = 5 + Math.floor(r() * 3), seats = [0, 1, 2, 3, 4, 5, 6].map(i => (so + i * 51) % 360);
  const order = shuffle([0, 1, 2, 3, 4, 5, 6]);
  const menu = [[J], [JS], [E], [['flapjack', 'fried']], [['flapjack', 'fried', 'syrup']]];
  if (kelp) menu.push([K], [EK], [['flapjack', 'fried', 'kelpcut']]);
  if (coffee) menu.push([['coffee'], 'mug'], [['coffee'], 'mug']);
  if (soup) menu.push([['soup'], 'bowl'], [['soup'], 'bowl']);
  const orders = [];
  for (let i = 0; i < n; i++) { const m = pick(menu), at = 1 + i * 4; orders.push(o(at, Math.min(48, 73 - at), order[i], m[0], pick(['puffer', 'turtle', 'eel', 'seal', 'blob']), m[1])); }
  const d = { name: 'Blue plate special', dish: 'No. ' + seed, seed, secs: 75, stations, seats, orders,
    say: 'A kitchen nobody has seen before, rearranged overnight by persons unknown.' };
  if (r() < .35) d.crab = Math.floor(r() * 360);
  return d;
}

root.Diner = { ARMS, DAYS, dishName, special, rng };
})(typeof globalThis !== 'undefined' ? globalThis : this);

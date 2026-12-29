// The event Doom's Matrixes: its times, the way of a player, the boxes and the matrices.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
globalThis.MatrixAccount = globalThis.MatrixAccount || {};
for (const f of ['math', 'puzzles', 'rewards', 'heroes', 'avatar', 'cloud', 'event']) require(`../js/${f}.js`);
const E = globalThis.MatrixEvent, P = globalThis.MatrixPuzzles, W = globalThis.MatrixRewards, V = globalThis.MatrixAvatar, M = globalThis.MatrixMath;
const MIN = 60e3, player = (side = 'hero') => ({ name: 'a', look: '', side, stones: 0, piece: false, m: '' });

test('the event opens on Tuesday 14:30, closes on Thursday 20:00 and ends on Saturday 12:00 in Israel', () => {
  const at = ms => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', weekday: 'long', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(ms);
  assert.deepEqual(Object.values(E.TIMES).map(at), ['Tuesday 29/12, 14:30', 'Thursday 31/12, 20:00', 'Saturday 02/01, 12:00']);
  const { open, close, end } = E.TIMES, four = { ...E.START, heroPieces: 4 }, five = { ...E.START, doomPieces: 5 };
  assert.deepEqual([[null, open - 1], [null, open], [four, close - 1], [five, open + 1], [four, close], [null, end - 1], [five, end]].map(([s, t]) => E.phase(s, t)), ['soon', 'open', 'open', 'closed', 'closed', 'closed', 'over']);
  const rules = fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8');
  for (const t of [open, close]) assert.ok(rules.includes(`timestamp.value(${t})`), 'the rules have the same times');
});

test('more pieces win, and then more stones', () => {
  const who = s => E.winner(s && { ...E.START, ...s });
  assert.deepEqual([{ heroPieces: 2, doomPieces: 1, doomStones: 30 }, { doomPieces: 1, heroStones: 9 }, { heroPieces: 1, doomPieces: 1, doomStones: 7, heroStones: 6 }, {}, null].map(who), ['hero', 'doom', 'doom', 'hero', 'hero']);
});

test('a player has one matrix at a time, waits after a mistake, and snaps with six stones', () => {
  const { begin, finish, snap } = E.STEPS; let f = player('doom'), s = { ...E.START }, t = E.TIMES.open;
  const go = step => { const now = step(f, s); if (now) [f, s] = now; return !!now; };
  assert.ok(go(begin(0, t))); assert.equal(E.busy(f), 0); assert.ok(!go(begin(1, t)), 'only one at a time');
  assert.ok(!go(finish(0, 2, 'stone', t)), 'not this attempt'); assert.ok(go(finish(0, 1, 'out', t))); assert.equal(E.busy(f), -1);
  assert.equal(E.wait(E.stonesOf(f)[0], t + MIN), 9 * MIN); assert.ok(!go(begin(0, t + 9 * MIN))); assert.ok(go(begin(1, t + MIN)), 'another stone does not wait'); assert.ok(go(finish(1, 1, 'late', t + 30 * MIN)));
  assert.deepEqual(E.earned(f), ['l1-1']); assert.deepEqual([f.stones, s.doomStones], [0, 0]);
  assert.ok(!go(snap())); t += 60 * MIN;
  for (let i = 0; i < 6; i++) { assert.ok(go(begin(i, t))); assert.ok(go(finish(i, E.stonesOf(f)[i].n, 'stone', t + MIN))); assert.ok(!go(begin(i, t + MIN)), 'a stone is won once'); assert.equal(E.earned(f).includes('half'), i >= 2); }
  assert.deepEqual([f.stones, s.doomStones, s.heroStones, s.doomPieces], [6, 6, 0, 0]); assert.ok(go(snap())); assert.ok(!go(snap()), 'one piece for each player'); assert.deepEqual([f.piece, s.doomPieces], [true, 1]);
  assert.deepEqual(E.earned(f), ['s0', 'l1-1', 's1', 's2', 's3', 's4', 's5', 'half', 'snap']); assert.ok(f.m.length < 1500);
  assert.deepEqual(E.due(f, false), ['st-space', 'st-mind', 'st-real', 'st-power', 'st-time', 'st-soul', 'gauntlet6', 'dark-piece']);
  assert.deepEqual([E.inTime(0, 15 * MIN), E.inTime(0, 15 * MIN + 1), E.inTime(5, 20 * MIN)], [true, false, true]);
  for (const m of ['', 'x', '{}', '[1,2]', 'null']) assert.equal(E.stonesOf({ m }).length, 6);
});

test('after a side has won, players go on for their own prizes until the closing time', () => {
  const { begin, finish, snap } = E.STEPS, done = { ...E.START, hero: 10, doom: 11, heroStones: 37, doomStones: 38, heroPieces: 5, doomPieces: 4 }; let f = player('doom'), s = done;
  const { open, close } = E.TIMES; assert.deepEqual([open - 1, open, close - 1, close].map(E.playing), [false, true, true, false]);
  for (let i = 0; i < 6; i++) { [f, s] = begin(i, open + i)(f, s); [f, s] = finish(i, 1, 'stone', open + i)(f, s); }
  [f, s] = snap()(f, s); assert.deepEqual([f.stones, f.piece], [6, true]); assert.equal(s, done, 'the numbers of the sides stay'); assert.equal(E.earned(f).length, 8);
});

test('whoever took part gets one small prize after the event closes', () => {
  const tried = E.STEPS.finish(0, 1, 'out', 5)(...E.STEPS.begin(0, 1)(player(), E.START))[0];
  assert.equal(E.collect(W.EMPTY, tried, false), W.EMPTY); assert.equal(E.collect(W.EMPTY, player(), true), W.EMPTY);
  const b = E.collect(W.EMPTY, tried, true); assert.deepEqual([b.owned, b.doom], [['doom-flag'], E.PRIZE]); assert.equal(E.collect(b, tried, true), b);
});

test('boxes hold what they promise, and each opens once', () => {
  assert.deepEqual(Object.values(E.POOL).map(l => l.length), [16, 18, 18]);
  const count = { normal: {}, special: {} }, size = { normal: 0, special: 0 };
  for (let i = 0; i < 6000; i++) for (const box of [`s${i}`, 'half']) {
    const type = E.typeOf(box), list = E.inside(`k${i}`, box); assert.equal(list.length, type === 'special' ? 5 : 3); assert.equal(new Set(list).size, list.length); size[type] += list.length;
    for (const id of list) count[type][W.item(id).box] = (count[type][W.item(id).box] || 0) + 1;
  }
  for (const type of ['normal', 'special']) for (const [r, want] of Object.entries(E.BOXES[type].chance)) { const got = 100 * count[type][r] / size[type]; assert.ok(Math.abs(got - want) < 1.5, `${type} ${r}: ${got}`); }
  const [b, found] = E.open(W.EMPTY, 'k', 's0'); assert.equal(found.length, 3); assert.deepEqual(b.opened, ['s0']); assert.deepEqual(b.owned, found.map(x => x.id)); assert.equal(E.open(b, 'k', 's0')[0], b);
});

test('copies give Doom points, and a third copy gives more points or a swap', () => {
  let b = { ...W.EMPTY, owned: ['hulk'], copies: { hulk: 1 } }; const pool = E.POOL.legendary;
  const key = Array.from({ length: 4000 }, (_, i) => `q${i}`).filter(k => E.inside(k, 's0').includes('hulk')).slice(0, 2); assert.equal(key.length, 2);
  b = E.open(b, key[0], 's0')[0]; const one = b.doom; assert.equal(b.copies.hulk, 2); assert.ok(one >= 100);
  b = E.open({ ...b, opened: [] }, key[1], 's0')[0]; assert.equal(b.copies.hulk, 3); assert.deepEqual(E.thirds(b), ['hulk']);
  const paid = E.settle(b, 'hulk'); assert.equal(paid.doom - b.doom, 250); assert.equal(paid.copies.hulk, 1); assert.ok(paid.owned.includes('hulk'));
  assert.equal(E.settle(b, 'hulk', 'mystique'), b, 'only the same rarity'); assert.equal(E.settle(paid, 'hulk'), paid);
  const swapped = E.settle(b, 'hulk', 'wings'); assert.deepEqual([swapped.copies.hulk, swapped.copies.wings, swapped.doom], [1, 1, b.doom]); assert.ok(swapped.owned.includes('wings')); assert.equal(E.swaps(swapped, 'hulk').includes('wings'), false); assert.ok(E.swaps(b, 'hulk').every(id => pool.includes(id)));
  const poor = { ...W.EMPTY, doom: 59 }, rich = E.buy({ ...W.EMPTY, doom: 130 }); assert.equal(E.buy(poor), poor); assert.deepEqual([rich.doom, E.waiting(null, rich)], [70, ['b0']]); assert.deepEqual(E.waiting(null, E.open(E.buy(rich), 'k', 'b0')[0]), ['b1']);
});

test('boxes opened on two devices are kept, and the same box counts once', () => {
  const base = { ...W.EMPTY, last: 3 }, a = E.open(base, 'k', 's0')[0], b = E.open(base, 'k', 's1')[0], both = W.merge(base, a, b), same = W.merge(base, a, E.open(base, 'k', 's0')[0]);
  assert.deepEqual(both.opened.sort(), ['s0', 's1']); assert.deepEqual([...both.owned].sort(), [...new Set([...a.owned, ...b.owned])].sort());
  assert.deepEqual([same.copies, same.doom, same.opened], [a.copies, a.doom, ['s0']]);
  const old = { v: 2, last: 1, played: 1, owned: ['cap'] }, up = W.upgrade(old, 9); assert.deepEqual([up.doom, up.copies, up.opened, up.bought], [0, {}, [], 0]);
});

test('every infinity matrix is as hard as it should be and can be solved', () => {
  const shapes = [[7, 7], [5, 5], [8, 8], [9, 9], [6, 6], [6, 6]];
  P.RAIDS.forEach((q, i) => { for (let k = 0; k < 8; k++) {
    const [p] = P.raid(E.seed('key', i, k), i), A = p.type === 'multiply' ? p.a : p.matrix; assert.equal(p.type, q.type); assert.deepEqual([A.length, A[0].length], shapes[i]); assert.deepEqual(P.raid(E.seed('key', i, k), i)[0], p, 'the same on every device');
    if (p.type === 'reduce') { const s = M.solve(p.matrix, p.unknowns); assert.ok(s && s.basis.length === p.unknowns - q.rank && s.basis.length >= 1 && s.basis.length <= 2, `${i}`); assert.ok(M.rref(p.matrix, p.unknowns).ops.length >= 20); }
    if (p.type === 'invert') assert.ok(p.answer && M.rref(M.augment(p.matrix), p.matrix.length).ops.length >= 14);
    if (p.type === 'multiply') assert.ok(p.a.flat().filter(x => Math.abs(x) > 4).length > 8);
  } });
});

test('the look fits the server with the longest names, and every new item has a drawing', () => {
  const long = k => W.ITEMS.filter(x => x.kind === k).map(x => x.id).sort((a, b) => b.length - a.length)[0];
  assert.ok(V.pack({ streak: 9999, ...Object.fromEntries(V.PARTS.map(k => [k, long(k)])) }).length <= 90);
  for (const x of W.ITEMS.filter(x => x.box || x.gift)) { const svg = V.draw({ streak: 5, [x.kind]: x.id }, { plain: true }); assert.ok(!/undefined|NaN|\[object/.test(svg), x.id); assert.notEqual(svg, V.draw({ streak: 5 }, { plain: true }), x.id); }
  assert.equal(W.ITEMS.filter(x => x.box).length, 52); assert.equal(new Set(W.ITEMS.map(x => x.id)).size, W.ITEMS.length);
});

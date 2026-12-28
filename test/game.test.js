const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/math.js');
require('../js/puzzles.js');
require('../js/rewards.js');
require('../js/heroes.js');
require('../js/avatar.js');
require('../js/cloud.js');
require('../js/battles.js');
require('../js/friends.js');
require('../js/learn.js');
const M = globalThis.MatrixMath, P = globalThis.MatrixPuzzles, W = globalThis.MatrixRewards;
const DAYS = 3000;
const days = Array.from({ length: DAYS }, (_, i) => P.daily(i + 1));
const show = A => A.map(r => r.map(M.fmt));

test('parse reads integers, fractions and decimals', () => {
  for (const [text, out] of [['3', '3'], ['-3', '−3'], ['−4/6', '−2/3'], ['0.5', '1/2'], ['-0,25', '−1/4'], ['-.5', '−1/2'], ['0', '0'], ['-0', '0']])
    assert.equal(M.fmt(M.parse(text)), out);
  for (const bad of ['', '-', '1/', '1/0', '/2', 'x', '1.2.3']) assert.equal(M.parse(bad), null);
});

test('rref and inverse on known matrices', () => {
  assert.deepEqual(show(M.rref([[0, 2, 4], [1, 1, 1]]).R), [['1', '0', '−1'], ['0', '1', '2']]);
  assert.deepEqual(show(M.inverse([[1, 2], [3, 4]])), [['−2', '1'], ['3/2', '−1/2']]);
  assert.equal(M.inverse([[1, 2], [2, 4]]), null);
  assert.equal(M.isRref([[1, 0, 2], [0, 1, 3], [0, 0, 0]]), true);
  assert.equal(M.isRref([[1, 1, 2], [0, 1, 3], [0, 0, 0]]), false);
});

test('row operations preserve the canonical form', () => {
  const A = M.toF(days[0][0].matrix);
  const B = [{ k: 'swap', i: 0, j: 2 }, { k: 'scale', i: 1, c: M.F(-2, 3) }, { k: 'add', i: 2, j: 0, c: M.F(5) }].reduce(M.rowOp, A);
  assert.ok(M.eqM(M.rref(A).R, M.rref(B).R));
});

test('a day is the same for everyone, and days differ', () => {
  assert.deepEqual(P.daily(7), P.daily(7));
  assert.equal(new Set(days.map(d => JSON.stringify(d))).size, DAYS);
  for (let i = 0; i < 4; i++) for (let d = 1; d < DAYS; d++) assert.notDeepEqual(days[d][i], days[d - 1][i]);
});

test('the day number follows the local calendar date', () => {
  assert.equal(P.dayNumber(new Date(2026, 11, 27, 0, 1)), 1);
  assert.equal(P.dayNumber(new Date(2026, 11, 27, 23, 59)), 1);
  assert.equal(P.dayNumber(new Date(2027, 0, 1, 12)), 6);
});

test('solve finds all solutions, and only solvable systems have them', () => {
  assert.equal(M.solve([[1, 1, 1], [2, 2, 3]], 2), null);
  const s = M.solve([[1, 2, 0, 3], [0, 0, 1, 4]], 3);
  assert.deepEqual([show([s.point]), show(s.basis)], [[['3', '0', '4']], [['−2', '1', '0']]]);
});

test('the listed row operations lead to the canonical form', () => {
  for (const [p] of days.slice(0, 200)) {
    const { R, ops } = M.rref(p.matrix, p.unknowns);
    assert.ok(M.eqM(ops.reduce(M.rowOp, M.toF(p.matrix)), R));
    assert.ok(M.isRref(R, p.unknowns) && !M.isRref(p.matrix, p.unknowns));
  }
});

test('every puzzle has a correct, reasonable answer', () => {
  let singular = 0;
  const kinds = { reduce: {}, homogeneous: {} };
  for (const [reduce, hom, mult, inv] of days) {
    for (const p of [reduce, hom]) {
      assert.ok(p.matrix.flat().every(x => Number.isInteger(x) && Math.abs(x) <= 9));
      assert.ok(M.rref(p.matrix).R.flat().every(x => x.d === 1 && Math.abs(x.n) <= 9));
      const s = M.solve(p.matrix, p.unknowns), kind = s ? s.basis.length : 'none';
      kinds[p.type][kind] = (kinds[p.type][kind] || 0) + 1;
      if (s) {
        assert.ok(M.satisfies(p.matrix, p.unknowns, s.point));
        assert.ok(s.basis.every(v => M.satisfies(p.matrix, p.unknowns, v, true)));
      }
    }
    // The first puzzle always has a constant that is not 0, the second never has one.
    assert.ok(reduce.matrix.some(r => r[reduce.unknowns] !== 0));
    assert.ok(hom.matrix.every(r => r[hom.unknowns] === 0));
    for (let i = 0; i < mult.a.length; i++) for (let j = 0; j < mult.b[0].length; j++)
      assert.equal(mult.answer[i][j].n, mult.a[i].reduce((s, x, k) => s + x * mult.b[k][j], 0));
    if (inv.answer) {
      const I = M.mulM(M.toF(inv.matrix), inv.answer);
      assert.ok(I.every((r, i) => r.every((x, j) => x.d === 1 && x.n === +(i === j))));
    } else {
      singular++;
      assert.ok(M.rref(inv.matrix).rank < inv.matrix.length);
    }
  }
  assert.ok(singular > DAYS * 0.2 && singular < DAYS * 0.4, `singular on ${singular} days`);
  assert.deepEqual(Object.keys(kinds.reduce).sort(), ['0', '1', '2', 'none']);
  assert.deepEqual(Object.keys(kinds.homogeneous).sort(), ['0', '1', '2']);
});

test('points are (1200 - seconds) x correct x streak, and never negative', () => {
  assert.equal(W.points(480, 4, 1), 2880);
  assert.equal(W.points(480, 3, 10), 21600);
  assert.equal(W.points(1200, 4, 5), 0);
  assert.equal(W.points(5000, 4, 5), 0);
  // Manual work is measured against 30 minutes, and paper against 25.
  assert.equal(W.points(1200, 4, 2, 'manual'), 4800);
  assert.equal(W.points(1200, 4, 2, 'paper'), 2400);
  assert.deepEqual([W.points(1800, 4, 2, 'manual'), W.points(1500, 4, 2, 'paper')], [0, 0]);
});

const play = (s, day, extra) => W.settle(s, { day, seconds: 600, ms: 600000, correct: 4, total: 4, ...extra });

test('streaks grow daily, pay rewards, and break on a missed day', () => {
  let s = W.EMPTY, sum = 0;
  for (let day = 1; day <= 10; day++) { const r = play(s, day); s = r.stats; sum += 600 * 4 * day; assert.equal(r.award.streak, day); }
  assert.equal(s.points, sum + 10000);
  assert.deepEqual([s.hints, s.freezes, s.owned], [2, 1, ['gold']]);
  assert.equal(play(s, 10), null, 'a day counts once');
  assert.equal(W.alive(s, 12), 10, 'one freeze covers one missed day');
  assert.equal(W.alive(s, 13), 0);
  const saved = play(s, 12);
  assert.deepEqual([saved.award.streak, saved.award.frozen, saved.stats.freezes], [11, 1, 0]);
  assert.equal(play(s, 13).award.streak, 1);
  assert.equal(play(s, 11, { correct: 2 }).award.earned, 600 * 2 * 11);
  assert.equal(play(s, 11, { correct: 0 }).award.streak, 0);
  assert.deepEqual(W.EMPTY.owned, []);
});

test('a round is paid by the way of solving that was chosen', () => {
  const award = mode => play(W.EMPTY, 1, { mode }).award;
  assert.deepEqual([award('computer').earned, award('manual').earned, award('paper').earned], [2400, 4800, 3600]);
  assert.equal(award('manual').limit, 1800);
});

test('changes made on two devices are joined', () => {
  const base = { ...W.EMPTY, last: 5, played: 5, streak: 2, longest: 2, points: 10000, owned: ['cap'] };
  const phone = play(base, 6).stats, computer = W.buy(W.buy({ ...base, mode: 'paper' }, 'sunset'), 'hints');
  for (const s of [W.merge(base, phone, computer), W.merge(base, computer, phone)]) {
    assert.equal(s.points, phone.points - W.item('sunset').price - W.item('hints').price);
    assert.deepEqual([s.last, s.played, s.streak, s.longest, s.hints, s.skin, s.mode], [6, 6, 3, 3, phone.hints + 1, 'sunset', 'paper']);
    assert.deepEqual([...s.owned].sort(), ['cap', 'sunset']);
  }
  // The same round, or the same gift, on both devices counts once.
  const again = play(base, 6, { correct: 1 }).stats;
  assert.equal(W.merge(base, again, phone).points, phone.points);
  const gifted = W.gift(base, 'admin1');
  assert.equal(W.merge(base, gifted, { ...gifted }).points, gifted.points);
  // Without a common beginning, the one further along is kept whole.
  assert.equal(W.merge(undefined, base, phone), phone);
  assert.equal(W.merge(undefined, phone, base), phone);
});

test('admin accounts are brought up to a million points, once', () => {
  const s = { ...W.EMPTY, points: 300 };
  for (const name of ['admin1', 'admin2', 'Admin1']) assert.equal(W.gift(s, name).points, 1e6);
  for (const name of ['admin', 'admin3', 'admin11', 'dana', 'constructor']) assert.equal(W.gift(s, name), s);
  // Accounts that had one or both of the earlier gifts get it too. What is spent later stays spent.
  for (const gifted of [true, 2]) assert.equal(W.gift({ ...s, points: 17000, gifted }, 'admin1').points, 1e6);
  const spent = { ...W.gift(s, 'admin1'), points: 40 };
  assert.equal(W.gift(spent, 'admin1'), spent);
  assert.equal(W.gift({ ...s, points: 1200000, gifted: 2 }, 'admin2').points, 1200000);
});

test('the shop charges once and refuses what cannot be paid', () => {
  let s = { ...W.EMPTY, points: W.item('sunset').price + 2000 };
  s = W.buy(s, 'sunset');
  assert.deepEqual([s.points, s.owned, s.skin], [2000, ['sunset'], 'sunset']);
  assert.equal(W.buy(s, 'sunset'), s);
  assert.equal(W.buy(s, 'chalk'), s);
  assert.equal(W.buy(s, 'gold'), s, 'streak prizes are not for sale');
  s = W.buy(s, 'hints');
  assert.deepEqual([s.points, s.hints], [2000 - W.item('hints').price, 1]);
  assert.equal(W.canBuy({ ...W.EMPTY, points: 1e6, freezes: 3 }, W.item('freezes')), false);
});

test('results saved by the first version still load', () => {
  const old = { last: 5, played: 3, streak: 2, longest: 2, best: 1000 };
  assert.deepEqual(W.upgrade(old, 5), { ...W.EMPTY, last: 4, played: 2, streak: 1, longest: 2, best: 1000 });
  assert.equal(W.upgrade(old, 6).streak, 2);
  assert.deepEqual(W.upgrade(null, 6), W.EMPTY);
});

test('the daily puzzles never change once they are out', () => {
  const hash = require('node:crypto').createHash('sha1');
  for (const d of days) hash.update(JSON.stringify(d));
  assert.equal(hash.digest('hex'), '60a3b1e6c17bf94d14a5ea91101bba6abeddbfa1');
});

for (const level of ['easy', 'medium', 'hard', 'extreme']) test(`training, ${level}: every exercise is sound`, () => {
  const kinds = {}, rows = { easy: 2, medium: 3, hard: 4, extreme: 6 }[level];
  let singular = 0, fractions = 0;
  for (let i = 0; i < 400; i++) {
    const round = P.drill(`t${i}`, 'all', level);
    assert.deepEqual(round.map(p => p.type), P.TYPES);
    const [reduce, hom, mult, inv] = round;
    for (const p of [reduce, hom]) {
      assert.equal(p.matrix.length, rows);
      assert.ok(!M.isRref(p.matrix, p.unknowns));
      const s = M.solve(p.matrix, p.unknowns), kind = p.type + (s ? s.basis.length : 'none');
      kinds[kind] = (kinds[kind] || 0) + 1;
      assert.ok(!s || M.satisfies(p.matrix, p.unknowns, s.point) && s.basis.length <= 2);
    }
    assert.ok(reduce.matrix.some(r => r[reduce.unknowns] !== 0));
    assert.ok(M.eqM(mult.answer, M.mulM(M.toF(mult.a), M.toF(mult.b))));
    if (!inv.answer) { singular++; assert.ok(M.rref(inv.matrix).rank < inv.matrix.length); }
    else if (inv.answer.flat().some(x => x.d > 1)) fractions++;
  }
  assert.ok(singular > 80 && singular < 160, `singular ${singular}`);
  if (level === 'hard') assert.equal(fractions, 400 - singular);
  assert.ok(kinds.reducenone && kinds.reduce0 && kinds.reduce1 && kinds.homogeneous0 && kinds.homogeneous1, JSON.stringify(kinds));
});

test('training pays less than a daily answer', () => {
  assert.deepEqual(W.LEVELS.map(l => W.drillPoints(200, l.id)), [50, 125, 250, 850]);
  assert.equal(W.drillPoints(1300, 'hard'), 0);
  assert.equal(W.drillPoints(3700, 'extreme'), 0);
  for (const l of W.LEVELS) assert.ok(W.drillPoints(200, l.id) < W.points(200, 1, 1));
});

// A battle of `keys`, the host first. p: what each of them says, over what a new player says.
const battle = (keys, p, { set = 'paper/easy/reduce', wait = [], at = 0 } = {}) => ({ id: 'x', at, born: 0, data: { host: keys[0], players: keys, names: keys, wait, set,
  p: Object.fromEntries(Object.entries(p).map(([k, e]) => [k, { on: true, look: '', ready: set, ms: 0, end: '', ...e }])) } });
const solved = ms => ({ ms, end: 'solved' }), gone = { on: false, ready: '' };

test('a battle starts when everyone answered and is ready for the same settings', () => {
  const { state } = globalThis.MatrixBattles, begun = (...a) => state(battle(...a), 'a', 0).started;
  assert.equal(begun(['a', 'b'], { a: {}, b: {} }), true);
  assert.equal(begun(['a', 'b', 'c'], { a: {}, b: {}, c: gone }), true);
  assert.equal(begun(['a', 'b'], { a: {}, b: { ready: '' } }), false);
  assert.equal(begun(['a', 'b'], { a: {}, b: { ready: 'paper/hard/reduce' } }), false);
  assert.equal(begun(['a', 'b', 'c'], { a: {}, b: {} }, { wait: ['c'] }), false);
  assert.equal(begun(['a', 'b'], { a: {}, b: gone }), false);
  assert.equal(begun(['a', 'b'], { a: { ready: 'paper/easy/invert' }, b: { ready: 'paper/easy/invert' } }, { set: 'paper/easy/invert' }), false);
  const product = { ready: 'paper/easy/multiply' };
  assert.equal(begun(['a', 'b', 'c'], { a: product, b: product, c: product }, { set: product.ready }), true);
  const off = state(battle(['a', 'b', 'c'], { a: gone, b: {}, c: {} }), 'b', 0);
  assert.deepEqual([off.started, off.off], [false, true]);
});

test('a battle of built matrices starts when both were sent, and only between two', () => {
  const { state } = globalThis.MatrixBattles, P = globalThis.MatrixPuzzles, set = 'computer/3/build', good = P.write(P.invent(3));
  const see = (p, set1 = set) => { const s = state(battle(Object.keys(p), Object.fromEntries(Object.entries(p).map(([k, m]) => [k, { ready: set1, ...(m === null ? {} : { m }) }])), { set: set1 }), 'a', 0); return [s.agreed, s.started]; };
  assert.deepEqual(see({ a: null, b: null }), [true, false]); assert.deepEqual(see({ a: good, b: null }), [true, false]); assert.deepEqual(see({ a: good, b: good }), [true, true]);
  assert.deepEqual(see({ a: good, b: good, c: good }), [false, false]); assert.deepEqual(see({ a: good, b: good }, 'computer/6/build'), [false, false]); assert.deepEqual(see({ a: good, b: good }, 'computer/easy/build'), [false, false]);
  for (const bad of ['', '1,2,3', '0,0,0,0;0,0,0,0;0,0,0,4', good.replace(/^-?\d/, '12'), good.replace(/^-?\d/, '<b>'), good + ';1,1,1,1', P.write(P.invent(4))]) assert.deepEqual(see({ a: good, b: bad }), [true, false], bad);
});

test('a built matrix can be solved with short numbers, and pays by its work', () => {
  const P = globalThis.MatrixPuzzles, W = globalThis.MatrixRewards, M = globalThis.MatrixMath;
  for (const n of [3, 4, 5]) for (let i = 0; i < 20; i++) {
    const A = P.invent(n), truth = M.solve(A, n); assert.equal(P.flaw(A), ''); assert.deepEqual(P.given(P.write(A), n), A);
    if (truth) { assert.ok(truth.basis.length <= 2); for (const x of [truth.point, ...truth.basis].flat()) assert.ok(M.eq(M.parse(M.fmt(x)), x) && M.fmt(x).length <= 9); }
  }
  assert.equal(P.flaw([[1, 2, 3, 4], [2, 4, 6, 8], [0, 0, 0, 0]]), ''); assert.equal(P.flaw([[1, 2, 3, 4], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0]].map(r => [...r, 0])), ''); assert.equal(P.flaw([0, 1, 2, 3].map(() => [1, 2, 3, 4, 5])), 'free');
  assert.equal(P.flaw([[10, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 1]]), 'range');
  assert.equal(W.buildLevel(P.effort([[1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 1, 1]])), 'easy'); assert.equal(W.buildLevel(P.effort([[2, -3, 5, 7], [4, 1, -6, 2], [3, 8, 1, -5]])), 'medium'); assert.equal(W.buildLevel(25), 'hard');
});

test('the shortest time wins a battle, and whoever does not finish in time loses', () => {
  const { state } = globalThis.MatrixBattles, see = (p, o, now = 0) => { const s = state(battle(Object.keys(p), p, o), 'a', now); return [s.over, s.winner, s.players.map(x => x.place)]; };
  assert.deepEqual(see({ a: solved(900), b: solved(800), c: { end: 'gaveUp' } }), [true, 'b', [2, 1, 0]]);
  assert.deepEqual(see({ a: solved(800), b: solved(800), c: solved(900) }), [true, '', [1, 1, 3]]);
  assert.deepEqual(see({ a: { end: 'gaveUp' }, b: { end: 'left' } }), [true, '', [0, 0]]);
  const min = 60e3, p = { a: solved(800), b: {} };
  assert.deepEqual(see(p, { at: min }, 6 * min), [false, '', [1, 0]]);
  assert.deepEqual(see(p, { at: min }, 6 * min + 1), [true, 'a', [1, 0]]);
  assert.deepEqual(see(p, { at: min, set: 'paper/extreme/reduce' }, 60 * min), [false, '', [1, 0]]);
  assert.equal(see({ a: { end: 'gaveUp' }, b: {} }, {}, 1e9)[0], false);
});

test('what other players wrote in a battle cannot break it', () => {
  const { state } = globalThis.MatrixBattles;
  const s = state(battle(['a', 'constructor', 'b'], { a: solved(5), b: { ms: -7, end: '<b>', look: 'x'.repeat(500) } }), 'a', 0), [, odd, b] = s.players;
  assert.deepEqual([odd.state, odd.result, b.result, b.look.length], ['out', null, { ms: 0, end: 'left' }, 90]);
  for (const set of ['', 'x', '<b>/easy/reduce', 'paper/constructor/reduce']) assert.equal(state(battle(['a', 'b'], { a: solved(5), b: {} }, { set }), 'a', 1e9).started, false);
});

test('swords and crowns open by wins, and cannot be bought', () => {
  const prizes = W.ITEMS.filter(x => x.wins), rich = { ...W.EMPTY, points: 1e6, wins: 4 };
  assert.ok(prizes.length >= 10 && prizes.every((x, i) => !i || x.wins > prizes[i - 1].wins));
  for (const x of prizes) assert.equal(W.owns(rich, x), x.wins <= 4);
  assert.equal((W.buy(rich, 'legend-sword') || rich).points, 1e6);
});

test('every lesson renders, and has one right answer that is not always first', () => {
  const L = globalThis.MatrixLearn({ matrix: A => `<i>${show(M.toF(A))}</i>`, formula: op => `${op.k}${op.c || ''}` }), first = [];
  L.LESSONS.forEach(({ quiz: [, options] }, i) => {
    const html = L.lesson(i);
    assert.doesNotMatch(html, /undefined|NaN|\[object/);
    assert.equal(options.filter(o => o[1]).length, 1);
    first.push(options[+html.match(/data-learn="quiz:(\d)"/)[1]][1]);
  });
  assert.ok(first.includes(true) && first.includes(false));
});

test('the avatar grows on the days that give prizes, and every part in the shop is drawn', () => {
  const V = globalThis.MatrixAvatar, ids = W.ITEMS.map(x => x.id);
  assert.deepEqual(V.STAGES.slice(2).map(x => x.days), W.REWARDS.map(x => x.days));
  assert.deepEqual([0, 1, 2, 3, 6, 7, 99, 100, 5000].map(n => V.stage(n).days), [0, 1, 1, 3, 3, 7, 50, 100, 100]);
  assert.equal(new Set(ids).size, ids.length);
  for (const kind of V.PARTS) {
    const goods = W.ITEMS.filter(x => x.kind === kind);
    assert.ok(goods.some(x => x.id === W.EMPTY[kind] && x.price === 0));
    assert.deepEqual(goods.filter(x => x.price || x.wins || x.box || x.gift || kind === 'color').map(x => x.id).sort(), Object.keys(V.DRAWN[kind]).sort());
    const pictures = goods.map(x => V.draw({ ...W.EMPTY, streak: 12, [kind]: x.id }, { mood: 'happy' }));
    assert.equal(new Set(pictures).size, goods.length);
    for (const svg of pictures) assert.doesNotMatch(svg, /undefined|NaN|\[object/);
  }
  const s = W.buy({ ...W.EMPTY, points: W.item('cap').price + 500 }, 'cap');
  assert.deepEqual([s.points, s.owned, s.hat], [500, ['cap'], 'cap']);
  // The halo of the first place is not a part that a player can put on a card.
  assert.notEqual(V.draw({ ...s, first: true }), V.draw(s));
  assert.equal(V.draw(V.unpack(V.pack({ ...s, first: true }))), V.draw(s));
  assert.doesNotMatch(V.draw({ ...s, first: true }), /undefined|NaN/);
});

test('an avatar that comes from another player is only looked up, never copied into the page', () => {
  const V = globalThis.MatrixAvatar, look = { ...W.EMPTY, streak: 45, hat: 'wizard', hold: 'wand' };
  assert.equal(V.draw(V.unpack(V.pack(look))), V.draw(look));
  const plain = V.draw(V.unpack('5,blue,,,,'));
  for (const bad of ['5,<b>,<b>,<b>,<b>,<b>', '5,constructor,toString,__proto__,valueOf,constructor']) assert.equal(V.draw(V.unpack(bad)), plain);
  for (const bad of ['', null, '<b>,x', 'Infinity', '-3']) assert.doesNotMatch(V.draw(V.unpack(bad)), /<b>|undefined|NaN|Infinity/);
  // firestore.rules allows 90 characters.
  const longest = Object.fromEntries(V.PARTS.map(k => [k, W.ITEMS.filter(x => x.kind === k).map(x => x.id).sort((a, b) => b.length - a.length)[0]]));
  assert.ok(V.pack({ streak: 9999, ...longest }).length <= 90);
});

test('extreme matrices are big, but can be done by hand', () => {
  for (let i = 0; i < 200; i++) for (const p of P.drill(`e${i}`, 'all', 'extreme')) {
    if (p.type === 'multiply') { assert.ok(p.a.length >= 4 && p.b.length >= 4 && p.b[0].length >= 4); continue; }
    const n = p.unknowns || p.matrix.length;
    assert.equal(n, p.type === 'invert' ? 4 : 6);
    assert.ok(p.matrix.flat().every(x => Math.abs(x) <= 9));
    let A = M.toF(p.type === 'invert' ? M.augment(p.matrix) : p.matrix);
    const { ops } = M.rref(A, n);
    for (const op of ops) { A = M.rowOp(A, op); assert.ok(A.flat().every(x => Math.abs(x.n) < 100 && x.d <= 6)); }
    assert.ok(ops.length >= 8, `${p.type} takes ${ops.length}`);
  }
});

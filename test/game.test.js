const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/math.js');
require('../js/puzzles.js');
const M = globalThis.MatrixMath, P = globalThis.MatrixPuzzles;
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

test('every puzzle has a correct, reasonable answer', () => {
  let singular = 0;
  const free = {};
  for (const [reduce, hom, mult, inv] of days) {
    for (const p of [reduce, hom]) {
      assert.ok(p.matrix.flat().every(x => Number.isInteger(x) && Math.abs(x) <= 9));
      assert.ok(!M.isRref(p.matrix));
      assert.ok(M.rref(p.matrix).R.flat().every(x => x.d === 1 && Math.abs(x.n) <= 9));
    }
    assert.equal(M.rref(reduce.matrix).rank, 3);
    assert.equal(hom.free, hom.matrix[0].length - M.rref(hom.matrix).rank);
    free[hom.free] = (free[hom.free] || 0) + 1;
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
  assert.deepEqual(Object.keys(free), ['0', '1', '2']);
});

// Exact rational arithmetic and the matrix operations the game needs.
// A fraction is {n, d} with d > 0 and gcd(n, d) = 1. A matrix is an array of rows.
globalThis.MatrixMath = (() => {
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  const F = (n, d = 1) => {
    if (!d) throw new RangeError('zero denominator');
    const g = gcd(n, d) || 1, s = d < 0 ? -1 : 1;
    return { n: (s * n) / g + 0, d: (s * d) / g };
  };
  const add = (a, b) => F(a.n * b.d + b.n * a.d, a.d * b.d);
  const mul = (a, b) => F(a.n * b.n, a.d * b.d);
  const div = (a, b) => F(a.n * b.d, a.d * b.n);
  const neg = a => F(-a.n, a.d);
  const eq = (a, b) => a.n === b.n && a.d === b.d;

  // Accepts 3, -3, 1/2, -1/2, 0.5 and 0,5. Returns null for anything else.
  const parse = text => {
    const s = String(text).trim().replace(/[−–]/g, '-').replace(',', '.');
    let m = /^([+-]?\d{1,6})(?:\/(\d{1,6}))?$/.exec(s);
    if (m) return m[2] !== undefined && !+m[2] ? null : F(+m[1], m[2] === undefined ? 1 : +m[2]);
    m = /^([+-]?)(\d{0,6})\.(\d{1,4})$/.exec(s);
    if (!m) return null;
    const d = 10 ** m[3].length;
    return F((m[1] === '-' ? -1 : 1) * (+m[2] * d + +m[3]), d);
  };
  const fmt = a => (a.n < 0 ? '−' : '') + Math.abs(a.n) + (a.d === 1 ? '' : '/' + a.d);

  const toF = M => M.map(r => r.map(x => (typeof x === 'number' ? F(x) : x)));
  const eqM = (A, B) => A.every((r, i) => r.every((x, j) => eq(x, B[i][j])));
  const mulM = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, x, k) => add(s, mul(x, B[k][j])), F(0))));

  // Row operations: {k:'add', i, j, c} Ri += c*Rj, {k:'scale', i, c} Ri *= c, {k:'swap', i, j}.
  const rowOp = (M, op) => {
    const A = M.map(r => r.slice());
    if (op.k === 'swap') [A[op.i], A[op.j]] = [A[op.j], A[op.i]];
    if (op.k === 'scale') A[op.i] = A[op.i].map(x => mul(x, op.c));
    if (op.k === 'add') A[op.i] = A[op.i].map((x, t) => add(x, mul(op.c, A[op.j][t])));
    return A;
  };

  // Reduced row echelon form. Only the first `cols` columns are reduced, so an augmented
  // matrix (A|b) can be brought to the point where its A part is canonical.
  // Also returns the pivot columns and the row operations that lead there.
  const rref = (M, cols = M[0].length) => {
    let A = toF(M), r = 0;
    const pivots = [], ops = [];
    const run = op => { ops.push(op); A = rowOp(A, op); };
    for (let c = 0; c < cols && r < A.length; c++) {
      const unit = A.findIndex((row, i) => i >= r && Math.abs(row[c].n) === 1 && row[c].d === 1);
      const p = unit >= 0 ? unit : A.findIndex((row, i) => i >= r && row[c].n);
      if (p < 0) continue;
      if (p !== r) run({ k: 'swap', i: r, j: p });
      if (!eq(A[r][c], F(1))) run({ k: 'scale', i: r, c: div(F(1), A[r][c]) });
      for (let i = 0; i < A.length; i++) if (i !== r && A[i][c].n) run({ k: 'add', i, j: r, c: neg(A[i][c]) });
      pivots.push(c); r++;
    }
    return { R: A, pivots, ops, rank: r };
  };
  const left = (M, cols) => toF(M).map(r => r.slice(0, cols));
  const isRref = (M, cols = M[0].length) => { const A = left(M, cols); return eqM(A, rref(A).R); };

  const augment = M => M.map((r, i) => [...r, ...r.map((_, j) => (i === j ? 1 : 0))]);
  // Inverse, or null when the matrix is singular.
  const inverse = M => {
    const n = M.length, { R, rank } = rref(augment(M), n);
    return rank === n ? R.map(r => r.slice(n)) : null;
  };

  // Solutions of an augmented system with n unknowns: null when there are none,
  // otherwise a particular solution and a basis of the homogeneous solutions.
  const solve = (M, n) => {
    const { R, pivots } = rref(M);
    if (pivots.includes(n)) return null;
    const at = (c, sign) => Array.from({ length: n }, (_, x) => {
      const row = pivots.indexOf(x);
      return row >= 0 ? (sign < 0 ? neg(R[row][c]) : R[row][c]) : F(+(x === c));
    });
    const free = Array.from({ length: n }, (_, x) => x).filter(x => !pivots.includes(x));
    return { point: at(n, 1), basis: free.map(c => at(c, -1)) };
  };
  // Does A·x equal b (or 0, for a direction)?
  const satisfies = (M, n, x, homogeneous) => toF(M).every(r =>
    eq(x.reduce((s, v, j) => add(s, mul(r[j], v)), F(0)), homogeneous ? F(0) : r[n]));

  return { F, add, mul, div, neg, eq, parse, fmt, toF, eqM, mulM, rowOp, rref, isRref, augment, inverse, solve, satisfies };
})();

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

  // Reduced row echelon form, with the pivot columns.
  const rref = M => {
    let A = toF(M), r = 0;
    const pivots = [];
    for (let c = 0; c < A[0].length && r < A.length; c++) {
      const p = A.findIndex((row, i) => i >= r && row[c].n);
      if (p < 0) continue;
      if (p !== r) A = rowOp(A, { k: 'swap', i: p, j: r });
      A = rowOp(A, { k: 'scale', i: r, c: div(F(1), A[r][c]) });
      for (let i = 0; i < A.length; i++) if (i !== r && A[i][c].n) A = rowOp(A, { k: 'add', i, j: r, c: neg(A[i][c]) });
      pivots.push(c); r++;
    }
    return { R: A, pivots, rank: r };
  };
  const isRref = M => eqM(toF(M), rref(M).R);

  // Inverse, or null when the matrix is singular.
  const inverse = M => {
    const n = M.length;
    const { R, pivots } = rref(M.map((r, i) => [...r, ...r.map((_, j) => (i === j ? 1 : 0))]));
    return pivots[n - 1] === n - 1 ? R.map(r => r.slice(n)) : null;
  };

  return { F, add, mul, div, neg, eq, parse, fmt, toF, eqM, mulM, rowOp, rref, isRref, inverse };
})();

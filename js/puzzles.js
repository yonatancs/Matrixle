// The four puzzles of a round, generated from a seed: the same seed gives everyone the same round.
globalThis.MatrixPuzzles = (() => {
  const { rref, inverse, mulM, toF } = globalThis.MatrixMath;

  // Day 1 of the game. The day number follows the player's own calendar date.
  const FIRST_DAY = Date.UTC(2026, 11, 27);
  const dayNumber = date => Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - FIRST_DAY) / 864e5) + 1;

  // FNV-1a hash of the seed, then mulberry32.
  const random = seed => {
    let a = 2166136261;
    for (const ch of seed) a = Math.imul(a ^ ch.charCodeAt(0), 16777619);
    const next = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
    const pick = list => list[int(0, list.length - 1)];
    const nonzero = m => pick([-1, 1]) * int(1, m);
    return { next, int, pick, nonzero };
  };

  const max = M => Math.max(...M.flat().map(Math.abs));
  const zeros = M => M.flat().filter(x => !x).length;
  const proportional = (a, b) => rref([a, b]).rank < 2;
  const anyProportional = M => M.some((r, i) => M.slice(i + 1).some(s => proportional(r, s)));

  // Scrambles rows with integer operations of determinant ±1, so clean answers stay clean.
  const scramble = (r, M, steps) => {
    const A = M.map(row => row.slice());
    for (let s = 0; s < steps; s++) {
      const i = r.int(0, A.length - 1), j = (i + r.int(1, A.length - 1)) % A.length, c = r.nonzero(2);
      A[i] = A[i].map((x, t) => x + c * A[j][t]);
    }
    return A;
  };

  // Pivot columns for a coefficient matrix with n unknowns: usually the first ones, sometimes not.
  const pivotColumns = (r, n, rank) => {
    const pivots = [0];
    while (pivots.length < rank) {
      const c = r.next() < 0.75 ? pivots.length : r.int(1, n - 1);
      if (!pivots.includes(c)) pivots.push(c);
    }
    return pivots.sort((a, b) => a - b);
  };

  // Levels for Hard mode. The daily round is the medium level, except that its inverse may also be 2×2.
  // systems: [unknowns, rank, solvable]. zeros: how many zeros the scrambled matrix may have.
  const LEVELS = {
    easy: {
      rows: 2, steps: [2, 4], limit: 6, free: 3, zeros: 1,
      systems: [[2, 2, 1], [2, 2, 1], [3, 2, 1], [3, 2, 1], [2, 1, 1], [2, 1, 0]],
      homogeneous: [[2, 2], [3, 2], [3, 2], [2, 1]],
      shapes: [[2, 2, 2]], entries: [-3, 4], inverse: [2],
    },
    medium: {
      rows: 3, steps: [6, 9], limit: 9, free: 4, zeros: 2,
      systems: [[3, 3, 1], [3, 3, 1], [4, 3, 1], [4, 3, 1], [3, 2, 1], [4, 2, 1], [3, 2, 0]],
      homogeneous: [[4, 2], [4, 3], [3, 2], [3, 3]],
      shapes: [[2, 3, 3], [3, 2, 3], [3, 3, 2], [3, 2, 2], [2, 3, 2]], entries: [-5, 6], inverse: [3],
    },
    hard: {
      rows: 4, steps: [8, 12], limit: 9, free: 4, zeros: 3,
      systems: [[4, 4, 1], [4, 4, 1], [4, 3, 1], [4, 3, 0], [4, 2, 1]],
      homogeneous: [[4, 4], [4, 3], [4, 3], [4, 2]],
      shapes: [[3, 3, 3], [4, 3, 3], [3, 4, 3]], entries: [-9, 9], inverse: [3], fractions: true,
    },
  };

  // An integer matrix whose canonical form has these pivots and small integers.
  // The first n columns are coefficients.
  const reducible = (r, level, cols, n, makePivots) => {
    for (;;) {
      const pivots = makePivots();
      const R = Array.from({ length: level.rows }, (_, i) => Array.from({ length: cols }, (_, j) =>
        i >= pivots.length ? 0 : pivots.includes(j) ? +(pivots[i] === j) : j > pivots[i] ? r.int(-level.free, level.free) : 0));
      if (R[0].some((_, j) => R.every(row => !row[j]))) continue;
      const A = scramble(r, R, r.int(...level.steps));
      if (max(A) > level.limit || zeros(A) > level.zeros || A.filter(row => !row[0]).length > 1) continue;
      // With rank 1 the rows are always proportional.
      if (pivots.filter(c => c < n).length > 1 && anyProportional(A.map(row => row.slice(0, n)))) continue;
      return A;
    }
  };

  // A system (A|b) with b ≠ 0: one solution, infinitely many, or none.
  const reduce = (r, level) => {
    const [unknowns, rank, solvable] = r.pick(level.systems);
    const matrix = reducible(r, level, unknowns + 1, unknowns, () => [...pivotColumns(r, unknowns, rank), ...(solvable ? [] : [unknowns])]);
    return { type: 'reduce', matrix, unknowns };
  };

  // A system (A|0).
  const homogeneous = (r, level) => {
    const [unknowns, rank] = r.pick(level.homogeneous);
    const matrix = reducible(r, level, unknowns, unknowns, () => pivotColumns(r, unknowns, rank)).map(row => [...row, 0]);
    return { type: 'homogeneous', matrix, unknowns };
  };

  const multiply = (r, level) => {
    const [m, k, n] = r.pick(level.shapes);
    const make = (rows, cols) => {
      for (;;) {
        const M = Array.from({ length: rows }, () => Array.from({ length: cols }, () => r.int(...level.entries)));
        if (zeros(M) <= 1) return M;
      }
    };
    const a = make(m, k), b = make(k, n);
    return { type: 'multiply', a, b, answer: mulM(toF(a), toF(b)) };
  };

  const determinant = A => A.length === 2 ? A[0][0] * A[1][1] - A[0][1] * A[1][0]
    : A[0].reduce((s, x, j) => s + (j % 2 ? -x : x) * determinant(A.slice(1).map(row => row.filter((_, t) => t !== j))), 0);

  // sizes: the possible n. fractions: a 3×3 whose inverse is not all integers.
  const invert = (r, { inverse: sizes, fractions }) => {
    const n = sizes.length > 1 ? (r.next() < 0.4 ? 2 : 3) : sizes[0], singular = r.next() < 0.3;
    for (;;) {
      let A;
      if (singular && n === 2) {
        const base = [r.nonzero(4), r.nonzero(4)], [s, t] = r.pick([[1, 2], [2, 3], [1, -2], [3, -2], [-1, 3]]);
        A = [base.map(x => x * s), base.map(x => x * t)];
      } else if (singular) {
        const p = [0, 0, 0].map(() => r.int(-4, 4)), q = [0, 0, 0].map(() => r.int(-4, 4));
        const s = r.nonzero(2), t = r.nonzero(2);
        A = [p, q];
        A.splice(r.int(0, 2), 0, p.map((x, i) => s * x + t * q[i]));
        if (rref(A).rank < 2 || anyProportional(A)) continue;
      } else if (n === 2) {
        A = [0, 0].map(() => [r.int(-6, 6), r.int(-6, 6)]);
        const det = Math.abs(determinant(A));
        if (det < 1 || det > 5) continue;
      } else if (fractions) {
        A = [0, 0, 0].map(() => [0, 0, 0].map(() => r.int(-5, 5)));
        const det = Math.abs(determinant(A));
        if (det < 2 || det > 4) continue;
      } else {
        A = scramble(r, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], r.int(5, 8));
      }
      if (max(A) > (n === 2 ? 12 : 7) || zeros(A) > n - 2 + (n === 3)) continue;
      const answer = inverse(A);
      if (answer && (answer.flat().some(x => Math.abs(x.n) > 9 + (fractions ? 10 : 0)) || answer.flat().filter(x => !x.n).length > 3)) continue;
      return { type: 'invert', matrix: A, answer };
    }
  };

  const MAKERS = { reduce, homogeneous, multiply, invert }, TYPES = Object.keys(MAKERS);
  // Each puzzle has its own stream, so changing one generator leaves the others' days alone.
  const build = (seed, types, level) => types.map((type, i) => MAKERS[type](random(`${seed}/${i}`), level));
  const daily = day => build(`matrixle-${day}`, TYPES, { ...LEVELS.medium, inverse: [2, 3] });
  // Hard mode: one type of exercise, or 'all' four, at a level.
  const drill = (seed, kind, level) => build(`${seed}/${level}`, kind === 'all' ? TYPES : [kind], LEVELS[level]);

  return { dayNumber, daily, drill, TYPES };
})();

// The four puzzles of a round, generated from a seed: the same seed gives everyone the same round.
globalThis.MatrixPuzzles = (() => {
  const { rref, rowOp, augment, inverse, mulM, toF, solve, fmt } = globalThis.MatrixMath;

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

  // The same for a big matrix: a step that would make a number too large is left out.
  const wander = (r, M, steps, limit) => {
    const A = M.map(row => row.slice());
    for (let tries = 0; tries < 4000 && steps > 0; tries++) {
      const i = r.int(0, A.length - 1), j = (i + r.int(1, A.length - 1)) % A.length, c = r.nonzero(2);
      const row = A[i].map((x, t) => x + c * A[j][t]);
      if (row.every(x => !x) || max([row]) > limit) continue;
      A[i] = row; steps--;
    }
    return A;
  };
  // Can it be done by hand? On the usual way to the canonical form of the first n columns, no
  // number has more than two digits and no denominator is above 6.
  const humane = (A, n) => {
    let B = toF(A);
    return rref(B, n).ops.every(op => { B = rowOp(B, op); return B.flat().every(x => Math.abs(x.n) < 100 && x.d <= 6); });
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

  // Levels for training. The daily round is the medium level, except that its inverse may also be 2×2.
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
    extreme: {
      rows: 6, steps: [35, 45], limit: 9, free: 5, zeros: 5, big: true,
      systems: [[6, 6, 1], [6, 6, 1], [6, 5, 1], [6, 5, 1], [6, 4, 1], [6, 5, 0]],
      homogeneous: [[6, 5], [6, 5], [6, 4], [6, 6]],
      shapes: [[4, 4, 4], [5, 4, 4], [4, 4, 5], [4, 5, 4]], entries: [-9, 9], inverse: [4],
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
      const A = level.big ? wander(r, R, r.int(...level.steps), level.limit) : scramble(r, R, r.int(...level.steps));
      if (max(A) > level.limit || zeros(A) > level.zeros || A.filter(row => !row[0]).length > 1) continue;
      // With rank 1 the rows are always proportional.
      if (pivots.filter(c => c < n).length > 1 && anyProportional(A.map(row => row.slice(0, n)))) continue;
      if (level.big && !humane(A, n)) continue;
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

  const unit = n => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => +(i === j)));
  const invertBig = (r, n) => {
    const singular = r.next() < 0.3;
    for (;;) {
      let A;
      if (singular) {
        A = Array.from({ length: n - 1 }, () => Array.from({ length: n }, () => r.int(-4, 4)));
        const by = A.map(() => r.nonzero(2));
        A.splice(r.int(0, n - 1), 0, A[0].map((_, j) => A.reduce((s, row, i) => s + by[i] * row[j], 0)));
        if (rref(A).rank < n - 1) continue;
      } else A = wander(r, unit(n), r.int(20, 30), 9);
      if (max(A) > 9 || zeros(A) > 2 || anyProportional(A) || !humane(augment(A), n)) continue;
      return { type: 'invert', matrix: A, answer: inverse(A) };
    }
  };
  // sizes: the possible n. fractions: a 3×3 whose inverse is not all integers.
  const invert = (r, { inverse: sizes, fractions }) => {
    if (sizes[0] > 3) return invertBig(r, sizes[0]);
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
  // Training: one type of exercise, or 'all' four, at a level.
  const drill = (seed, kind, level) => build(`${seed}/${level}`, kind === 'all' ? TYPES : [kind], LEVELS[level]);

  /* ---------- The six infinity matrices of the event ---------- */
  // size: rows and columns, with the column of constants among them. Of the two-digit numbers on the
  // usual way few are left out here, because nobody reduces these without some.
  const RAIDS = [
    { type: 'reduce', size: 7, rank: 5, steps: 34 },
    { type: 'invert', size: 5, steps: 34 },
    { type: 'reduce', size: 8, rank: 6, steps: 44 },
    { type: 'reduce', size: 9, rank: 6, steps: 50 },
    { type: 'invert', size: 6, steps: 40 },
    { type: 'multiply', size: 6 },
  ];
  // Each player gets their own matrices, and a new one on every attempt.
  const raid = (seed, i) => {
    const { type, size: n, rank, steps } = RAIDS[i], r = random(`raid/${seed}/${i}`);
    if (type === 'multiply') return [multiply(r, { shapes: [[n, n, n]], entries: [-9, 9] })];
    if (type === 'reduce') return [{ type, unknowns: n - 1, matrix: reducible(r, { rows: n, steps: [steps, steps + 8], limit: 9, free: 4, zeros: n, big: true }, n, n - 1, () => pivotColumns(r, n - 1, rank)) }];
    for (;;) {
      const A = wander(r, unit(n), steps, 9);
      if (max(A) > 9 || zeros(A) > n || anyProportional(A) || !humane(augment(A), n)) continue;
      return [{ type, matrix: A, answer: inverse(A) }];
    }
  };

  /* ---------- Matrices that players build for each other ---------- */
  // n equations with n unknowns: n rows of n + 1 whole numbers from −9 to 9.
  const REACH = 9;
  const custom = matrix => ({ type: 'reduce', matrix, unknowns: matrix.length });
  // What is wrong with a built matrix: 'range', 'free' when its answer needs more than two
  // parameters, or 'long' when the answer or the way to it has numbers that are hard to write. '' is fine.
  const flaw = matrix => {
    const n = matrix.length;
    if (!matrix.flat().every(x => Number.isInteger(x) && Math.abs(x) <= REACH)) return 'range';
    const { rank, ops } = rref(matrix, n);
    if (rank < n - 2) return 'free';
    const small = B => B.flat().every(x => Math.abs(x.n) <= 9999 && x.d <= 9999), truth = solve(matrix, n);
    let B = toF(matrix);
    return ops.every(op => small(B = rowOp(B, op))) && (!truth || [truth.point, ...truth.basis].flat().every(x => fmt(x).length <= 8)) ? '' : 'long';
  };
  const write = matrix => matrix.map(row => row.join(',')).join(';');
  // The matrix in a text that another player sent, or null when it is not a fair one of this size.
  const given = (text, n) => {
    const matrix = String(text || '').split(';').map(row => row.split(',').map(x => (/^-?\d$/.test(x) ? +x : NaN)));
    return matrix.length === n && matrix.every(row => row.length === n + 1) && !flaw(matrix) ? matrix : null;
  };
  // A fair matrix to begin from.
  const invent = n => {
    const r = random(`invent-${Math.random()}`);
    for (let tries = 0; ; tries++) {
      // Fewer large numbers the longer it takes.
      const most = Math.max(3, REACH - Math.floor(tries / 40)), matrix = Array.from({ length: n }, () => Array.from({ length: n + 1 }, () => r.int(-most, most)));
      if (zeros(matrix) <= 2 && !flaw(matrix)) return matrix;
    }
  };
  // How many row operations the usual way takes. It sets what a built matrix pays.
  const effort = matrix => rref(matrix, matrix.length).ops.length;

  return { random, dayNumber, daily, drill, TYPES, RAIDS, raid, REACH, custom, flaw, write, given, invent, effort };
})();

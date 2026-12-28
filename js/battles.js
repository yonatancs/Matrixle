// Battles: everyone solves the same matrix, and the fastest wins. In a battle of the kind 'build'
// each of two players builds a matrix for the other one. One Firestore record per battle, which
// stays as the history. No page code here.
//   host, players (keys, the host first), names (beside players), wait (invited, no answer yet),
//   set: 'mode/level/kind', which only the host changes. For 'build' the level is the size, and
//   p: what each player says, by key: {on: taking part, look, ready: the set agreed to, ms, end},
//   and m: the matrix built for the other player, once it is sent.
//   end is '' until the player is done, and then 'solved', 'gaveUp' or 'left'.
globalThis.MatrixBattles = (() => {
  const A = globalThis.MatrixAccount, C = globalThis.MatrixCloud, P = globalThis.MatrixPuzzles;
  const MOST = 6; // players in one battle
  // An invitation that nobody answered is over after ten minutes.
  const FRESH = 10 * 60e3;
  // Once someone solved the matrix, the others have this many minutes from the last result. After
  // that they are taken as gone, so nobody can take back a win by closing the page.
  const WAIT = { easy: 5, medium: 10, hard: 20, extreme: 60, 3: 10, 4: 20, 5: 40 };
  const MODES = ['computer', 'manual', 'paper'], LEVELS = ['easy', 'medium', 'hard', 'extreme'], SIZES = ['3', '4', '5'], SOLVE = ['reduce', 'homogeneous'];
  // The settings of a new battle. kind: 'multiply', 'build', or anything else for a system to reduce.
  const setOf = ({ mode, level, kind }) => (kind === 'build' ? `${mode}/${level}/build` : kind === 'multiply' ? `paper/${level}/multiply` : `${mode}/${level}/${SOLVE[Math.floor(Math.random() * 2)]}`);
  const sound = (mode, level, kind) => MODES.includes(mode) && (kind === 'build' ? SIZES : [...SOLVE, 'multiply'].includes(kind) ? LEVELS : []).includes(level);
  const ME = { on: true, look: '', ready: '', ms: 0, end: '' };
  const path = id => `/battles/${id}`;

  // What a record means. Pure, and careful: other players wrote parts of it.
  //   {id, me, host, set, mode, level, kind, players: [{key, name, me, host, state: 'wait' | 'on' | 'out',
  //    ready, look, given: the matrix they built, result: null | {ms, end}, place}], agreed, started,
  //    over, winner, until, at, born}
  // agreed: nobody is waited for and all who take part, two or more with the host, are ready. Then the
  // battle starts, except that both matrices of 'build' must be sent first. off: the host left before the start.
  const state = ({ id, data: d, at, born }, me, now) => {
    const [mode, level, kind] = String(d.set).split('/'), fair = sound(mode, level, kind);
    const own = Object.hasOwn;
    const players = d.players.map((key, i) => {
      const e = own(d.p, key) ? { ...ME, ...d.p[key] } : null;
      return { key, name: d.names[i], me: key === me, host: i === 0, state: e && e.on ? 'on' : d.wait.includes(key) ? 'wait' : 'out', ready: !!e && e.on && e.ready === d.set,
        look: e ? String(e.look).slice(0, 90) : '', given: fair && kind === 'build' && e && e.m ? P.given(e.m, +level) : null, result: e && e.end ? { ms: Math.max(0, Number(e.ms) || 0), end: ['solved', 'gaveUp'].includes(e.end) ? e.end : 'left' } : null };
    });
    const on = players.filter(x => x.state === 'on'), agreed = fair && !d.wait.length && on.length > 1 && (kind !== 'build' || on.length === 2) && players[0].state === 'on' && on.every(x => x.ready);
    const started = agreed && (kind !== 'build' || on.every(x => x.given));
    const until = started && on.some(x => x.result && x.result.end === 'solved') ? at + WAIT[level] * 60e3 : 0;
    if (until && now > until) for (const x of on) x.result = x.result || { ms: 0, end: 'left' };
    for (const x of players) x.place = started && x.result && x.result.end === 'solved' ? 1 + on.filter(y => better(y.result, x.result) > 0).length : 0;
    const over = started && on.every(x => x.result), first = players.filter(x => x.place === 1);
    return { id, me, host: d.host, set: d.set, mode, level, kind, players, agreed, started, over, winner: over && first.length === 1 ? first[0].key : '', until, at, born, off: !started && players[0].state !== 'on' };
  };
  // Above 0 when a is the better result, 0 for a draw. The shorter time wins; not solving loses.
  const better = (a, b) => { const t = r => (r && r.end === 'solved' ? r.ms : Infinity), x = t(a), y = t(b); return x === y ? 0 : x < y ? 1 : -1; };

  // The same, with names that were checked. null stays null.
  const view = async (user, r) => {
    if (!r) return null;
    const names = await Promise.all(r.data.players.map((key, i) => C.nameOf(r.data.names[i], key)));
    return state({ ...r, data: { ...r.data, names } }, await A.keyOf(user.name), C.now());
  };

  // rivals: [{key, name}]. set: {mode, level, kind}.
  const create = async (user, rivals, set, look) => {
    const me = await A.keyOf(user.name), others = rivals.filter((x, i) => x.key !== me && rivals.findIndex(y => y.key === x.key) === i).slice(0, MOST - 1);
    // Names of records count down, so that a search gives the newest first.
    const id = `${1e13 - Date.now()}-${[...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('')}`;
    const data = { host: me, players: [me, ...others.map(x => x.key)], names: [user.name, ...others.map(x => x.name)], wait: others.map(x => x.key),
      set: setOf(set), p: { [me]: { ...ME, look } } };
    const version = await C.save(user, path(id), data);
    return state({ id, data, at: Date.parse(version), born: Date.parse(version) }, me, C.now());
  };

  // Battles that wait for this player's answer, newest first.
  const incoming = async user => {
    const me = await A.keyOf(user.name), list = [];
    for (const r of await C.find(user, 'battles', [['wait', 'ARRAY_CONTAINS', me]], 5)) {
      // Old ones are refused, so they are not fetched again.
      if (r.age > FRESH) answer(user, r.id, false).catch(() => {});
      else try { list.push(await view(user, r)); } catch { /* not a record that this site wrote */ }
    }
    return list;
  };
  const fetchOne = async (user, id) => view(user, await C.get(user, path(id)));

  // Every change below returns the battle as it is after it, or null if it is gone.
  const edit = async (user, id, f) => {
    const me = await A.keyOf(user.name);
    return view(user, await C.change(user, path(id), (d, r) => {
      const s = state(r, me, C.now()), mine = { ...ME, on: false, ...d.p[me] }, e = f(d, s, mine);
      return e && { ...d, ...e.data, p: { ...d.p, [me]: { ...mine, ...e.mine } } };
    }));
  };
  const answer = (user, id, yes, look = '') => edit(user, id, (d, s) => (d.wait.includes(s.me) ? { data: { wait: d.wait.filter(k => k !== s.me) }, mine: { ...ME, on: yes, look } } : null));
  // set: the settings the player saw and is ready for, or ''.
  const ready = (user, id, set, look) => edit(user, id, (d, s, mine) => (s.agreed || !mine.on ? null : { mine: { ready: set, look } }));
  // Changing the level or the way takes back everyone's "ready", which names the old ones.
  const settle = (user, id, { mode, level }) => edit(user, id, (d, s) => (s.agreed ? null : { data: { set: `${mode}/${level}/${s.kind}` } }));
  // Sends the matrix built for the other player. It cannot be changed after that.
  const give = (user, id, matrix) => edit(user, id, (d, s, mine) => (!s.agreed || s.started || mine.m ? null : { mine: { m: P.write(matrix) } }));
  const without = (user, id, key) => edit(user, id, d => {
    const i = d.players.indexOf(key), off = list => list.filter((_, t) => t !== i);
    return d.wait.includes(key) ? { data: { players: off(d.players), names: off(d.names), wait: d.wait.filter(k => k !== key) } } : null;
  });
  // A result that comes after the battle was closed is not written: it could open the battle again.
  const finish = (user, id, { ms, end }) => edit(user, id, (d, s, mine) => (mine.end || !s.started || s.over ? null : { mine: { ms: Math.round(ms), end } }));
  // Before the start this only frees the place, and when the host goes nobody is waited for.
  const leave = (user, id) => edit(user, id, (d, s, mine) => (mine.end || !mine.on || s.over ? null : s.started ? { mine: { end: 'left' } } : { data: d.host === s.me ? { wait: [] } : {}, mine: { on: false, ready: '' } }));

  // All the battles with one other player, newest first.
  const history = async (user, key) => {
    const list = await C.find(user, 'battles', [['players', 'ARRAY_CONTAINS', await A.keyOf(user.name)], [`p.\`${key}\`.on`, 'EQUAL', true]], 300);
    return (await Promise.all(list.map(r => view(user, r)))).filter(s => s.over && s.players.find(x => x.me).state === 'on');
  };

  return { MOST, FRESH, state, better, create, incoming, fetch: fetchOne, answer, ready, settle, give, without, finish, leave, history };
})();

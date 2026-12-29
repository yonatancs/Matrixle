// The event Doom's Matrixes: when it runs, the two sides, the six infinity stones, the pieces of
// Tal Keinan and the boxes. No page code here.
globalThis.MatrixEvent = (() => {
  const A = globalThis.MatrixAccount, C = globalThis.MatrixCloud, P = globalThis.MatrixPuzzles, W = globalThis.MatrixRewards;
  // Israel is two hours ahead of UTC in winter. firestore.rules has the same times.
  // open: the opening story, the sides and the matrices. close: no more matrices. The winner and the
  // ending story come then, or once a side has won, and boxes can still be opened. end: nothing of it is shown any more, and what was won stays.
  const TIMES = { open: Date.UTC(2026, 11, 29, 12, 30), close: Date.UTC(2026, 11, 31, 18, 0), end: Date.UTC(2027, 0, 2, 10, 0) };
  const GOAL = 5, REST = 10 * 60e3; // pieces that win, and the wait for another matrix of the same stone
  const SIDES = { hero: 'הלוחמים של טל', doom: 'הלוחמים של דום' };
  // In the order of MatrixPuzzles.RAIDS. item: the stone among the player's items.
  const STONES = [
    { id: 'space', item: 'st-space', name: 'אבן החלל', color: '#2f8bff', minutes: 15 },
    { id: 'mind', item: 'st-mind', name: 'אבן התודעה', color: '#ffcf3a', minutes: 15 },
    { id: 'reality', item: 'st-real', name: 'אבן המציאות', color: '#e5383b', minutes: 15 },
    { id: 'power', item: 'st-power', name: 'אבן הכוח', color: '#9b4dff', minutes: 15 },
    { id: 'time', item: 'st-time', name: 'אבן הזמן', color: '#2fbf62', minutes: 15 },
    { id: 'soul', item: 'st-soul', name: 'אבן הנשמה', color: '#ff8a2b', minutes: 20 },
  ];

  // state: what both sides did together, open to everyone. null before the first player joins.
  const START = { hero: 0, doom: 0, heroStones: 0, doomStones: 0, heroPieces: 0, doomPieces: 0 };
  const won = s => !!s && Math.max(s.heroPieces, s.doomPieces) >= GOAL;
  const phase = (state, now) => (now < TIMES.open ? 'soon' : now >= TIMES.end ? 'over' : now >= TIMES.close || won(state) ? 'closed' : 'open');
  // The matrices stay open until the closing time also after a side has won: for stones, boxes and
  // items. What both sides did together no longer changes then.
  const playing = now => now >= TIMES.open && now < TIMES.close;
  // More pieces win, and then more stones. If all is equal the universe is saved.
  const winner = state => { const s = state || START; return (s.heroPieces - s.doomPieces || s.heroStones - s.doomStones) >= 0 ? 'hero' : 'doom'; };

  /* ---------- One player ---------- */
  // fighter: {name, look, side, stones: how many, piece, m}. m is a text with the six stones, each
  // {n: matrices begun, at: when the last one began, out: when it ended without a stone, or 0,
  // got: whether the stone was won, late: which matrices were solved after their time}.
  const BLANK = { n: 0, at: 0, out: 0, got: false, late: [] };
  const stonesOf = f => {
    let list = [];
    try { list = JSON.parse(f.m); } catch { /* as if nothing was played */ }
    return STONES.map((_, i) => ({ ...BLANK, ...(Array.isArray(list) ? list[i] : null) }));
  };
  const running = x => x.n > 0 && !x.got && !x.out;
  // The stone whose matrix is on the table, or -1. Only one at a time.
  const busy = f => stonesOf(f).findIndex(running);
  // How long until this stone can be tried again.
  const wait = (x, now) => (x.got || !x.out ? 0 : Math.max(0, x.out + REST - now));
  const inTime = (i, ms) => ms <= STONES[i].minutes * 60e3;
  const seed = (key, i, n) => `${key}-${i}-${n}`;

  // The changes that a player makes, as (fighter, state) → [fighter, state], or null when it cannot be.
  const edit = (f, i, more) => ({ ...f, m: JSON.stringify(stonesOf(f).map((x, k) => (k === i ? { ...x, ...more(x) } : x))) });
  const plus = (s, k) => (won(s) ? s : { ...s, [k]: s[k] + 1 });
  const smaller = s => (s.hero === s.doom || won(s) ? (Math.random() < 0.5 ? 'hero' : 'doom') : s.hero < s.doom ? 'hero' : 'doom');
  const STEPS = {
    begin: (i, now) => (f, s) => { const x = stonesOf(f)[i]; return x.got || busy(f) >= 0 || wait(x, now) ? null : [edit(f, i, y => ({ n: y.n + 1, at: now, out: 0 })), s]; },
    // how: 'stone', 'late' (a box and no stone) or 'out'.
    finish: (i, n, how, now) => (f, s) => {
      const x = stonesOf(f)[i];
      if (!running(x) || x.n !== n) return null;
      return how === 'stone' ? [{ ...edit(f, i, () => ({ got: true })), stones: f.stones + 1 }, plus(s, `${f.side}Stones`)]
        : [edit(f, i, y => ({ out: now, late: how === 'late' ? [...y.late, n] : y.late })), s];
    },
    snap: () => (f, s) => (f.piece || f.stones < STONES.length ? null : [{ ...f, piece: true }, plus(s, `${f.side}Pieces`)]),
  };

  const STATE = '/doom/state', mine = key => `/fighters/${key}`;
  const look = async user => { const r = await C.get(user, STATE); return r && r.data; };
  const fetch = async user => { const r = await C.get(user, mine(await A.keyOf(user.name))); return r && r.data; };
  // Runs one step on the server: the player's record and the shared one change together, or neither.
  // Returns {fighter, state} as they are afterwards. join: makes the record of a new player.
  const run = async (user, step, join) => {
    const key = await A.keyOf(user.name);
    for (let tries = 0; ; tries++) {
      const [f, s] = await Promise.all([C.get(user, mine(key)), C.get(user, STATE)]), state = s ? s.data : START;
      const now = f ? { fighter: f.data, state } : null, next = f ? step && step(f.data, state) : join && join(state);
      if (!next) return now;
      const list = [{ path: mine(key), data: next[0], version: f && f.version }];
      if (next[1] !== state) list.push({ path: STATE, data: next[1], version: s && s.version });
      try { await C.commit(user, list); return { fighter: next[0], state: next[1] }; }
      catch (e) {
        // Someone else changed the shared record in between, so the rules saw other numbers.
        if (e.code !== 'conflict' && e.code !== 'denied' || tries > (e.code === 'denied' ? 2 : 9)) throw e;
        await new Promise(r => setTimeout(r, 60 + Math.random() * 300 * (tries + 1)));
      }
    }
  };
  const join = (user, look) => run(user, null, s => { const side = smaller(s); return [{ name: user.name, look, side, stones: 0, piece: false, m: '' }, plus(s, side)]; });
  const begin = (user, i) => run(user, STEPS.begin(i, C.now()));
  const finish = (user, { i, n, how, at }) => run(user, STEPS.finish(i, n, how, at));
  const snap = user => run(user, STEPS.snap());
  // Everyone who joined, by side and then by what they won.
  const people = async user => (await Promise.all((await C.find(user, 'fighters', [['stones', 'GREATER_THAN_OR_EQUAL', 0]], 100, 'stones'))
    .map(async r => ({ ...r.data, name: await C.nameOf(r.data.name, r.id) })))).sort((a, b) => b.piece - a.piece || b.stones - a.stones);

  /* ---------- Boxes and items ---------- */
  // Items that come only from boxes, by rarity.
  const POOL = Object.fromEntries(Object.keys(W.RARITY).map(r => [r, W.ITEMS.filter(x => x.box === r).map(x => x.id)]));
  // chance: of a hundred, for each item in the box.
  const BOXES = {
    normal: { name: 'תיבת איוונט', items: 3, chance: { rare: 84, epic: 15, legendary: 1 } },
    special: { name: 'תיבה מיוחדת', items: 5, chance: { rare: 40, epic: 45, legendary: 15 } },
  };
  const PRICE = 60; // of a normal box, in Doom points
  const EXTRA = { rare: [10, 25], epic: [30, 75], legendary: [100, 250] }; // Doom points for a second and a third copy
  const PRIZE = 10; // Doom points for taking part
  // Every box has a name of its own, so that no box is opened twice, also from two devices: 's0' for
  // a stone, 'l0-2' for a matrix solved late, 'half' after three stones, 'snap', and 'b0' when bought.
  const typeOf = box => (box === 'half' || box === 'snap' ? 'special' : 'normal');
  const earned = f => {
    if (!f) return [];
    const list = stonesOf(f);
    return [...list.flatMap((x, i) => [...x.late.map(n => `l${i}-${n}`), ...(x.got ? [`s${i}`] : [])]), ...(f.stones >= 3 ? ['half'] : []), ...(f.piece ? ['snap'] : [])];
  };
  const waiting = (f, bank) => [...earned(f), ...Array.from({ length: bank.bought }, (_, n) => `b${n}`)].filter(b => !bank.opened.includes(b));
  // The items in a box. The same player always finds the same in it.
  const inside = (key, box) => {
    const { items, chance } = BOXES[typeOf(box)], r = P.random(`box/${key}/${box}`), list = [];
    while (list.length < items) {
      const roll = r.int(1, 100), rarity = roll <= chance.legendary ? 'legendary' : roll <= chance.legendary + chance.epic ? 'epic' : 'rare';
      const id = r.pick(POOL[rarity]);
      if (!list.includes(id)) list.push(id);
    }
    return list;
  };
  // Puts one copy of an item in the bank. A third copy waits for a choice: points or a swap.
  const add = (bank, id) => {
    const had = bank.owned.includes(id), n = had ? bank.copies[id] || 1 : 0, points = n === 1 || n >= 3 ? EXTRA[W.item(id).box][0] : 0;
    return [{ ...bank, owned: had ? bank.owned : [...bank.owned, id], copies: { ...bank.copies, [id]: Math.min(3, n + 1) }, doom: bank.doom + points }, { id, n: n + 1, points }];
  };
  // Opens a box: [the bank after it, what was found, each {id, n: which copy, points}].
  const open = (bank, key, box) => {
    if (bank.opened.includes(box)) return [bank, []];
    let now = { ...bank, opened: [...bank.opened, box] };
    const found = inside(key, box).map(id => { let x; [now, x] = add(now, id); return x; });
    return [now, found];
  };
  const buyable = bank => bank.doom >= PRICE;
  const buy = bank => (buyable(bank) ? { ...bank, doom: bank.doom - PRICE, bought: bank.bought + 1 } : bank);
  const thirds = bank => Object.keys(bank.copies).filter(id => bank.copies[id] >= 3);
  // What a third copy can be swapped for: items of the same rarity that are not here yet.
  const swaps = (bank, id) => POOL[W.item(id).box].filter(x => !bank.owned.includes(x));
  // Settles a third copy: for points, or for the item `to`. One copy stays.
  const settle = (bank, id, to) => {
    if (!(bank.copies[id] >= 3) || to && !swaps(bank, id).includes(to)) return bank;
    const one = { ...bank, copies: { ...bank.copies, [id]: 1 } };
    return to ? add(one, to)[0] : { ...one, doom: one.doom + EXTRA[W.item(id).box][1] };
  };
  // The items that come with what a player did: the stones, and after the snap the full gauntlet and
  // the piece. Whoever began at least one matrix gets a small prize once it is all over.
  const due = (f, closed) => (!f ? [] : [...stonesOf(f).flatMap((x, i) => (x.got ? [STONES[i].item] : [])), ...(f.piece ? ['gauntlet6', f.side === 'hero' ? 'piece' : 'dark-piece'] : []),
    ...(closed && stonesOf(f).some(x => x.n) ? ['doom-flag'] : [])]);
  const collect = (bank, f, closed) => {
    const fresh = due(f, closed).filter(id => !bank.owned.includes(id));
    return fresh.length ? { ...bank, owned: [...bank.owned, ...fresh], doom: bank.doom + (fresh.includes('doom-flag') ? PRIZE : 0) } : bank;
  };

  return { TIMES, GOAL, REST, SIDES, STONES, START, BOXES, PRICE, EXTRA, PRIZE, POOL, STEPS, phase, playing, won, winner, stonesOf, running, busy, wait, inTime, seed, look, fetch, join, begin, finish, snap, people,
    typeOf, earned, waiting, inside, open, buyable, buy, thirds, swaps, settle, due, collect };
})();

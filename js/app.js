{
  const M = globalThis.MatrixMath, P = globalThis.MatrixPuzzles, W = globalThis.MatrixRewards, A = globalThis.MatrixAccount, D = globalThis.MatrixDuel, V = globalThis.MatrixAvatar;
  const $ = id => document.getElementById(id);
  const app = $('app'), clock = $('clock'), wallet = $('wallet');

  const NAMES = { reduce: 'דירוג מטריצה', homogeneous: 'מערכת הומוגנית', multiply: 'כפל מטריצות', invert: 'מטריצה הופכית' };
  // How the player works: the site computes each row operation, the player computes it,
  // or everything is done on paper and only the result is typed.
  const MODES = { computer: 'מחשב', manual: 'ידני', paper: 'דף ועט' };
  const HOW = {
    computer: 'בוחרים פעולה והאתר מחשב.',
    manual: 'בוחרים פעולות לחץ, ומחשבים לבד את השורות שהשתנו. החלפת שורות נעשית לבד.',
    paper: 'פותרים בדף וכותבים כאן רק את התוצאה.',
  };
  const TASKS = {
    reduce: 'דרגו את <bdi dir="ltr">(A|b)</bdi> לצורה קנונית וכתבו את מרחב הפתרונות.',
    homogeneous: 'דרגו את <bdi dir="ltr">Ax = 0</bdi> לצורה קנונית וכתבו את מרחב הפתרונות.',
    multiply: 'מלאו את תוצאת המכפלה.',
    invert: 'מצאו את <bdi dir="ltr">A⁻¹</bdi> בעזרת דירוג של <bdi dir="ltr">(A|I)</bdi>, או קבעו שאין הופכית.',
  };

  // Browser storage may be blocked; the game then remembers only until the page closes.
  const memory = {};
  const device = {
    get: k => { try { return JSON.parse(localStorage.getItem('matrixle.' + k)) ?? memory[k] ?? null; } catch { return memory[k] ?? null; } },
    set: (k, v) => { memory[k] = v; try { localStorage.setItem('matrixle.' + k, JSON.stringify(v)); } catch { /* kept until the page closes */ } },
    drop: k => { delete memory[k]; try { localStorage.removeItem('matrixle.' + k); } catch { /* nothing was kept */ } },
  };
  // The signed-in player, or null. Each account has its own copy here, apart from the guest's.
  let who = A.available ? device.get('account') : null;
  const slot = k => (who ? `u.${who.uid}.${k}` : k);
  const store = { get: k => device.get(slot(k)), set: (k, v) => device.set(slot(k), v), drop: k => device.drop(slot(k)) };

  const today = () => P.dayNumber(new Date());
  const time = ms => {
    const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), two = n => String(n).padStart(2, '0');
    return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
  };

  const num = n => n.toLocaleString('en-US');
  const esc = t => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`); // names are typed by other people
  const nick = t => `<bdi><b>${esc(t)}</b></bdi>`;
  const ltr = t => `\u2066${t}\u2069`; // keeps a formula left to right inside Hebrew text

  /* ---------- State ---------- */
  // game: {v, day, mode, practice, kind, level, seed, splits: [{ms, errors, hints, gaveUp, missed, ops, mode}], cur,
  //   phase: 'play' | 'solved' | 'done', award}. mode is the way of solving the
  //   daily round, chosen once. kind and level belong to training (practice). duel: the seed of a 1V1
  //   match, which is also practice as far as points and corrections go.
  // cur.steps: [{ops, rows}]. The site computes a step without rows; otherwise rows holds what the
  //   player typed for each changed row. cur.draft: the operations on the arrow being worked on.
  // cur.stage is 'rows' or 'space', cur.params the chosen number of parameters ('none' for no
  //   solution), cur.cells the typed text by input id, cur.shown whether mistakes are marked. After a wrong answer
  //   in the daily round, cur.fault says what was wrong and cur.marks colours the typed cells by id.
  let view = 'home', game = null, puzzles = [];
  let bank = W.upgrade(store.get('stats'), today()); // points, streak and purchases
  const setBank = s => { bank = s; store.set('stats', s); dress(); touch(); };
  const dress = () => { document.documentElement.dataset.skin = bank.skin; wallet.textContent = `${num(bank.points)} נק׳`; };
  let ui = {}; // the row-operation panel, not saved; adding: choosing one more operation for the arrow

  const fresh = (mode = bank.mode) => ({ start: Date.now(), errors: 0, hints: 0, mode, steps: [], draft: [], cells: {}, stage: 'rows', params: null, shown: false });
  const resetUi = () => { ui = { k: 'add', i: 1, j: 0, c: '', adding: false }; };
  const load = g => {
    if (g.cur.ops) g.cur = { ...fresh(), ...g.cur, mode: 'computer', steps: g.cur.ops.map(op => ({ ops: [op] })), ops: undefined };
    if (!g.practice && !g.mode) g.mode = g.cur.mode || 'computer'; // rounds begun before the choice existed
    game = g;
    puzzles = g.practice ? P.drill(g.seed, g.kind, g.level) : P.daily(g.day);
    resetUi();
  };
  const start = extra => {
    load({ v: 2, day: today(), practice: false, ...extra, splits: [], cur: fresh(extra.mode), phase: 'play' });
    view = 'play'; save(); touch(); render(); scrollTo(0, 0);
  };
  const startDrill = () => start({ practice: true, ...bank.drill, seed: `drill-${Math.random()}` });
  const save = () => { if (game.duel) store.set('duel', game); else if (!game.practice) { store.set('game', game); touch(4000); } };
  const daily = () => { const g = store.get('game'); return g && g.v === 2 && g.day === today() ? g : null; };

  const index = () => game.splits.length - (game.phase === 'play' ? 0 : 1);
  const puzzle = () => puzzles[index()];
  const isRight = s => !s.gaveUp && !s.missed;
  const quality = s => (!isRight(s) ? 2 : s.errors ? 1 : 0);
  const total = () => game.splits.reduce((s, x) => s + x.ms, 0) + (game.phase === 'play' ? Date.now() - game.cur.start : 0);

  const record = () => {
    if (game.practice) {
      const earned = game.splits.reduce((sum, x) => sum + (isRight(x) ? W.drillPoints(Math.floor(x.ms / 1000), game.level) : 0), 0);
      game.award = { earned };
      return setBank({ ...bank, points: bank.points + earned });
    }
    const ms = total();
    const done = W.settle(bank, { day: game.day, ms, seconds: Math.floor(ms / 1000), correct: game.splits.filter(isRight).length, total: puzzles.length, mode: game.mode });
    if (done) { game.award = done.award; setBank(done.stats); }
  };

  // how: undefined when solved, 'gaveUp', or 'missed' for a wrong answer in the daily round.
  const finish = how => {
    const { start: from, errors, hints, steps, mode } = game.cur;
    game.splits.push({ ms: Date.now() - from, errors, hints, gaveUp: how === 'gaveUp', missed: how === 'missed', mode, ops: steps.reduce((n, x) => n + x.ops.length, 0) });
    game.phase = 'solved';
    if (game.duel) report({ ms: game.splits[0].ms, gaveUp: how === 'gaveUp' });
    save(); if (!game.duel) touch();
    render();
    if (how === 'missed') scrollTo(0, 0);
  };
  const next = () => {
    if (game.duel) { game.phase = 'done'; save(); return openDuel(); }
    if (game.splits.length === puzzles.length) {
      game.phase = 'done'; view = 'results'; record();
    } else {
      game.phase = 'play'; game.cur = fresh(game.mode); resetUi();
    }
    save(); touch(); render(); scrollTo(0, 0);
  };

  /* ---------- Account ---------- */
  // sync: {version, dirty, base}: the version last seen on the server, whether this device has
  // changes it does not, and the stats of that version. Everything works from the local copy; the
  // server follows behind.
  const synced = () => store.get('sync') || { version: null, dirty: false };
  const snapshot = () => ({ stats: store.get('stats'), game: store.get('game') });
  let edits = 0, timer = 0, running = null, trouble = '', look = 0; // look: when to ask the server again
  const touch = (wait = 1500) => {
    if (!who) return;
    edits++; store.set('sync', { ...synced(), dirty: true });
    clearTimeout(timer); timer = setTimeout(sync, wait);
  };
  const grant = () => { const s = who ? W.gift(bank, who.name) : bank; if (s !== bank) setBank(s); };
  // Takes data from the server. base: the stats there, when data also has changes made here.
  const adopt = ({ data, version }, base) => {
    const old = JSON.stringify(store.get('game'));
    store.set('stats', W.upgrade(data.stats, today())); store.set('game', data.game); store.set('sync', { version, dirty: !!base, base: base || data.stats });
    bank = store.get('stats'); dress(); grant();
    const g = daily(), moved = JSON.stringify(data.game) !== old;
    if (view === 'play' && !game.practice) {
      // The round went on at another device: go on from there.
      if (!moved) return;
      if (g) { load(g); view = g.phase === 'done' ? 'results' : 'play'; } else view = 'home';
    } else if (view === 'choose' && g) view = 'home';
    else if (view !== 'home' && view !== 'shop') return;
    const y = scrollY;
    render(); scrollTo(0, y);
  };
  // Both sides changed: join the stats, and keep the round that is further along.
  const joined = (mine, theirs) => {
    const far = ({ game: g }) => (g ? [g.day, g.splits.length + (g.phase === 'done'), g.cur.steps.length] : [0, 0, 0]);
    const ahead = (a, b) => { const i = a.findIndex((x, t) => x !== b[t]); return i >= 0 && a[i] > b[i]; };
    const base = synced().base, up = s => W.upgrade(s, today());
    return { stats: W.merge(base && up(base), up(mine.stats), up(theirs.stats)), game: ahead(far(theirs), far(mine)) ? theirs.game : mine.game };
  };
  const exchange = async () => {
    const user = who, { version, dirty } = synced(), at = edits;
    const push = async (data, over) => { const v = await A.push(user, data, over); if (who === user) store.set('sync', { version: v, dirty: edits !== at, base: data.stats }); };
    if (dirty) {
      try { return await push(snapshot(), version); } catch (e) { if (e.code !== 'conflict' && e.code !== 'missing') throw e; }
    }
    const remote = await A.pull(user);
    if (who !== user || edits !== at) return; // changed while waiting: sync() goes again
    if (!remote) return push(snapshot(), null);
    if (!dirty) { if (remote.version !== version) adopt(remote); else store.set('sync', { version, dirty, base: remote.data.stats }); return; }
    const data = joined(snapshot(), remote.data);
    adopt({ data, version: remote.version }, remote.data.stats);
    await push(data, remote.version);
  };
  const sync = () => {
    if (!who) return Promise.resolve();
    const at = edits;
    look = Date.now() + 10e3;
    running = running || exchange().then(() => '', e => e.code || 'server').then(code => {
      running = null;
      if (code === 'conflict') { look = Date.now() + 1000; return; } // another device saved just now
      if (!code && edits !== at) { clearTimeout(timer); timer = setTimeout(sync, 300); }
      if (code) look = Date.now() + (code === 'busy' ? 120e3 : 20e3);
      if (trouble !== code) { trouble = code; if (view === 'home') render(); }
    });
    return running;
  };
  // While someone is here, what other devices saved shows up by itself.
  const watch = () => { if (who && !document.hidden && trouble !== 'signin' && Date.now() > look && Date.now() - active < 10 * 60e3) sync(); };
  const enter = (user, remote) => {
    const guest = snapshot();
    who = user; device.set('account', user); trouble = '';
    if (synced().dirty) { bank = W.upgrade(store.get('stats'), today()); dress(); sync(); } // changes from before the sign-in expired
    else if (remote) adopt(remote);
    else {
      // A new account takes over what was played here without one.
      store.set('stats', guest.stats); store.set('game', guest.game);
      device.drop('stats'); device.drop('game');
      touch(); sync();
    }
    grant(); meet();
  };
  const leave = async () => {
    if (match) await quit();
    await sync(); if (synced().dirty) await sync(); // the first may have begun before the last change
    if (!synced().dirty) for (const k of ['stats', 'game', 'sync', 'listed']) store.drop(k);
    clearTimeout(timer); invites = []; notice(); who = null; trouble = ''; device.drop('account');
    bank = W.upgrade(store.get('stats'), today()); dress(); goHome();
  };

  const PROBLEMS = {
    name: 'בחרו שם משתמש.', long: `שם המשתמש יכול להיות עד ${A.NAME_MAX} תווים.`, password: `הסיסמה צריכה להיות לפחות ${A.PASSWORD_MIN} תווים.`,
    taken: 'השם הזה כבר תפוס. בחרו שם אחר.', wrong: 'שם המשתמש או הסיסמה לא נכונים.', busy: 'היו יותר מדי ניסיונות. נסו שוב בעוד כמה דקות.',
    offline: 'אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.',
  };
  let joining = true, typedName = ''; // the account screen: sign-up or sign-in
  const accountView = () => {
    app.innerHTML = `<section class="total"><h2>${joining ? 'הרשמה' : 'כניסה'}</h2><p>עם חשבון, הנקודות והרצף נשמרים ועוברים איתכם לכל מכשיר.</p></section>
      <form class="panel entry" id="account">
        <div class="tabs two"><button type="button" data-joining="1" aria-pressed="${joining}">הרשמה</button><button type="button" data-joining="" aria-pressed="${!joining}">כניסה</button></div>
        <label for="username">שם משתמש</label><input id="username" name="username" dir="auto" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="${A.NAME_MAX}">
        <label for="password">סיסמה</label><input id="password" name="password" type="password" dir="ltr" autocomplete="${joining ? 'new' : 'current'}-password">
        ${joining ? `<p class="note">לפחות ${A.PASSWORD_MIN} תווים. אי אפשר לשחזר סיסמה, אז כדאי לזכור אותה.</p>` : ''}
        <p class="say" id="say" role="status"></p>
        <button class="main" id="enter">${joining ? 'הרשמה' : 'כניסה'}</button>
      </form>
      <div class="foot"><button type="button" class="quiet" id="guest">להמשיך בלי חשבון</button></div>
      <p class="note">בלי חשבון ההתקדמות נשמרת רק בדפדפן הזה, והוא עלול לשכוח אותה.</p>`;
    $('username').value = typedName;
    $(typedName ? 'password' : 'username').focus({ preventScroll: true });
  };
  const submitAccount = async () => {
    const name = $('username').value, password = $('password').value, button = $('enter'), join = joining;
    const problem = join ? A.problem(name, password) : !A.clean(name) ? 'name' : !password ? 'wrong' : '';
    if (problem) return say(PROBLEMS[problem]);
    button.disabled = true; say('רק רגע…', false);
    try {
      const user = await (join ? A.signUp : A.signIn)(name, password);
      const remote = join ? null : await A.pull(user);
      if (remote) user.name = remote.name;
      typedName = '';
      enter(user, remote); goHome();
    } catch (e) {
      if (!button.isConnected) return;
      button.disabled = false; say(PROBLEMS[e.code] || 'משהו השתבש. נסו שוב.');
    }
  };
  const accountBox = () => {
    if (!A.available) return '';
    if (!who) return '<div class="who"><button type="button" class="quiet" id="to-account">הרשמה או כניסה</button><p class="note">בלי חשבון ההתקדמות נשמרת רק בדפדפן הזה.</p></div>';
    const note = trouble === 'signin' ? '<button type="button" class="quiet" id="to-account">צריך להיכנס שוב</button>'
      : trouble ? '<p class="note">אין חיבור לשרת. בינתיים הכול נשמר כאן.</p>' : '';
    return `<div class="who"><p>מחוברים בתור <b id="who"></b> <button type="button" class="quiet" id="leave">יציאה</button></p>${note}</div>`;
  };

  /* ---------- Pieces ---------- */
  const cell = (x, cls = '') => { const t = M.fmt(x); return `<span class="${cls}${t.length > 4 ? ' long' : ''}">${t}</span>`; };
  // One matrix. item(i, j) gives the HTML of an entry, and split draws the bar of an augmented
  // matrix before that column.
  const grid = (rows, cols, split, item) => {
    const bar = split > 0 && split < cols;
    return `<div class="mx${cols > 5 ? ' wide' : ''}" style="grid-template-columns:${bar ? `repeat(${split},auto) 2px repeat(${cols - split},auto)` : `repeat(${cols},auto)`}">${
      Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => (bar && j === split ? '<i class="bar"></i>' : '') + item(i, j)).join('')).join('')}</div>`;
  };
  const matrix = (A, cls = () => '', split = -1) => { const B = M.toF(A); return grid(B.length, B[0].length, split, (i, j) => cell(B[i][j], cls(i, j))); };
  const input = (id, r, c, label) => `<input id="${id}" data-r="${r}" data-c="${c}" inputmode="none" autocomplete="off" maxlength="9" aria-label="${label}">`;
  const entry = (prefix, i, j) => input(`${prefix}-${i}-${j}`, i, j, `שורה ${i + 1} עמודה ${j + 1}`);
  const inputs = (prefix, rows, cols, split) => grid(rows, cols, split, (i, j) => entry(prefix, i, j));
  const pad = () => `<div class="pad" aria-label="מקלדת מספרים">${['1', '2', '3', '4', '5', '−', '⌫', '6', '7', '8', '9', '0', '/', '⏎'].map(k =>
    `<button type="button" data-key="${k}"${{ '−': ' aria-label="החלפת סימן"', '⌫': ' aria-label="מחיקה"', '⏎': ' aria-label="המשך"', '/': ' aria-label="קו שבר"' }[k] || ''}>${k}</button>`).join('')}</div>`;
  const say = (text, err = true) => { const el = $('say'); if (el) { el.textContent = text; el.className = 'say' + (err ? ' err' : ''); } };

  const isRows = p => p.type !== 'multiply';
  const isSystem = p => p.type === 'reduce' || p.type === 'homogeneous';
  const width = p => p.unknowns || p.matrix.length; // columns left of the bar
  const board = p => M.toF(p.type === 'invert' ? M.augment(p.matrix) : p.matrix);
  const toOp = o => ({ ...o, c: o.c && M.parse(o.c) });
  const follow = (A, ops) => ops.map(toOp).reduce(M.rowOp, A);
  // The rows the player has to compute. A swap only moves rows, so the site moves them, also when
  // they were computed earlier on the same arrow.
  const changed = ops => ops.reduce((list, { k, i, j }) => (k === 'swap' ? list.map(r => (r === i ? j : r === j ? i : r)) : [...new Set([...list, i])]), []).sort();
  // Every matrix so far, from the given one to the current one.
  const chain = p => game.cur.steps.reduce((list, { ops, rows }) => {
    const B = follow(list[list.length - 1], ops);
    return [...list, rows ? B.map((r, i) => (rows[i] ? rows[i].map(M.parse) : r)) : B];
  }, [board(p)]);
  const current = p => chain(p).pop();
  const big = A => A.flat().some(x => Math.abs(x.n) > 9999 || x.d > 9999);
  // The first step whose typed rows do not follow from its operations.
  const mistake = p => {
    const list = chain(p);
    for (const [t, { ops, rows }] of game.cur.steps.entries()) {
      if (!rows) continue;
      const exact = follow(list[t], ops), bad = exact.map((r, i) => i).filter(i => !M.eqM([exact[i]], [list[t + 1][i]]));
      if (bad.length) return { step: t + 1, bad };
    }
    return null;
  };

  /* ---------- Row operations ---------- */
  const formula = ({ k, i, j, c }) => {
    const R = n => 'R' + (n + 1), f = c && M.parse(c);
    if (k === 'swap') return `${R(i)} ↔ ${R(j)}`;
    if (!f || !f.n) return '';
    const size = M.fmt(M.F(Math.abs(f.n), f.d)), s = size === '1' ? '' : f.d > 1 ? `(${size})` : size;
    return k === 'scale' ? `${R(i)} → ${f.n < 0 ? '−' : ''}${s}${R(i)}` : `${R(i)} → ${R(i)} ${f.n < 0 ? '−' : '+'} ${s}${R(j)}`;
  };
  const pickers = (key, off) => puzzle().matrix.map((_, r) =>
    `<button type="button" data-pick="${key}" data-row="${r}" aria-pressed="${ui[key] === r}"${off === r ? ' disabled' : ''}>R${r + 1}</button>`).join('');
  const picker = (label, key, off) => `<div class="pick"><span>${label}</span><div role="group" aria-label="${label}">${pickers(key, off)}</div></div>`;
  const factor = '<input id="factor" inputmode="none" autocomplete="off" maxlength="9" placeholder="−2" aria-label="המקדם">';

  const panel = () => `<form class="panel" id="ops">
    <div class="tabs">${[['add', 'הוספת כפולה'], ['scale', 'כפל שורה'], ['swap', 'החלפת שורות']].map(([k, t]) =>
      `<button type="button" data-kind="${k}" aria-pressed="${ui.k === k}">${t}</button>`).join('')}</div>
    ${ui.k === 'add' ? picker('משנים את', 'i') + `<div class="pick"><span>מוסיפים לה</span><div role="group" aria-label="מוסיפים לה">${factor}<b>·</b>${pickers('j', ui.i)}</div></div>`
      : ui.k === 'scale' ? picker('משנים את', 'i') + `<div class="pick"><span>כופלים ב־</span><div>${factor}</div></div>`
      : picker('שורה אחת', 'i') + picker('שורה שנייה', 'j', ui.i)}
    <div class="acts">${game.cur.mode === 'manual'
      ? `<button class="main" id="apply">הוספה לחץ <bdi dir="ltr" id="formula"></bdi></button>${ui.adding ? '<button type="button" class="line" id="stop-adding">ביטול</button>'
        : `<button type="button" class="line" id="undo"${game.cur.steps.length ? '' : ' disabled'}>לצעד הקודם</button>`}`
      : `<button class="main" id="apply">ביצוע <bdi dir="ltr" id="formula"></bdi></button><button type="button" class="line" id="undo"${game.cur.steps.length ? '' : ' disabled'}>ביטול פעולה</button>`}</div>
  </form>`;
  const preview = () => { const f = formula(ui); $('formula').textContent = f; $('apply').disabled = !f; };

  // The matrix that operations apply to, with row names that choose the target row.
  const rowsBoard = (p, choosing) => {
    const bad = game.cur.shown && mistake(p), last = bad && bad.step === game.cur.steps.length ? bad.bad : [];
    const mark = i => (last.includes(i) ? 'bad' : !choosing ? '' : i === ui.i ? 'to' : ui.k !== 'scale' && i === ui.j ? 'from' : '');
    return `<div class="rows">${choosing ? `<div class="names">${p.matrix.map((_, r) => `<button type="button" data-pick="i" data-row="${r}" aria-label="בחירת שורה ${r + 1}">R${r + 1}</button>`).join('')}</div>` : ''}
      ${matrix(current(p), mark, width(p))}</div>`;
  };

  const arrow = (inside, extra = '') => `<div class="arrow"><div class="ops">${inside}</div><i class="shaft"></i>${extra}</div>`;
  const opsText = ops => ops.map(o => `<span>${formula(o)}</span>`).join('');
  const past = p => {
    const { steps, shown } = game.cur, bad = shown && mistake(p);
    if (!steps.length) return '';
    const list = chain(p);
    return `<details class="past"${bad && bad.step < steps.length ? ' open' : ''}><summary>הצעדים הקודמים (${steps.length})</summary><div>${steps.map((x, t) =>
      matrix(list[t], i => (bad && bad.step === t && bad.bad.includes(i) ? 'bad' : ''), width(p)) + arrow(opsText(x.ops))).join('')}</div></details>`;
  };

  // Manual work: the matrix, an arrow with the chosen operations, and the next matrix, where the
  // rows that changed are left for the player.
  const manualBoard = p => {
    const { draft } = game.cur, choosing = !draft.length || ui.adding, A = follow(current(p), draft), rows = changed(draft);
    const chips = draft.map((o, t) => `<button type="button" data-drop="${t}" aria-label="הסרת ${formula(o)}">${formula(o)} <b>×</b></button>`).join('');
    return `${past(p)}<div class="flow">${rowsBoard(p, choosing)}
      ${arrow(chips || '<em>בחרו פעולה</em>', choosing ? '' : '<button type="button" class="more" id="add-more">+ עוד פעולה</button>')}
      ${choosing ? '' : grid(A.length, A[0].length, width(p), (i, j) => (rows.includes(i) ? entry('m', i, j) : cell(A[i][j])))}</div>`;
  };
  const paperBoard = p => {
    const n = p.matrix.length;
    return `<div class="flow">${matrix(p.matrix, undefined, width(p))}${arrow('<em>בדף</em>')}
      ${isSystem(p) ? inputs('f', n, p.unknowns + 1, p.unknowns) : `<div class="rows"><span>A⁻¹ =</span>${inputs('f', n, n)}</div>`}</div>`;
  };
  // What the player typed as the final matrix on paper.
  const paperMatrix = p => p.matrix.map((r, i) => r.map((_, j) => M.parse(game.cur.cells[`f-${i}-${j}`] || '')));

  const clearCells = prefix => { for (const id of Object.keys(game.cur.cells)) if (id.startsWith(prefix)) delete game.cur.cells[id]; };
  const apply = () => {
    const { cur } = game, op = { k: ui.k, i: ui.i }, manual = cur.mode === 'manual';
    if (ui.k !== 'scale') op.j = ui.j;
    if (ui.k !== 'swap') op.c = ui.c;
    if (!formula(op)) return;
    const ops = manual ? [...cur.draft, op] : [op];
    if (big(follow(current(puzzle()), ops))) return say('המספרים גדולים מדי. נסו פעולה אחרת.');
    if (manual) {
      // Rows that were already filled for the arrow stay, unless this operation changes them again.
      // A swap moves them.
      if (op.k === 'swap') {
        const { cells } = cur, moved = Object.entries(cells).filter(([id]) => id.startsWith(`m-${op.i}-`) || id.startsWith(`m-${op.j}-`));
        for (const [id] of moved) delete cells[id];
        for (const [id, text] of moved) { const [, r, c] = id.split('-'); cells[`m-${+r === op.i ? op.j : op.i}-${c}`] = text; }
      } else clearCells(`m-${op.i}-`);
      cur.draft = ops;
    } else { cur.steps.push({ ops }); cur.draft = []; clearCells('m-'); }
    ui.c = ''; ui.adding = false; cur.shown = false;
    save(); render();
  };
  const dropOp = t => {
    // With a swap on the arrow a row may belong elsewhere now, so everything is filled again.
    clearCells(game.cur.draft.some(o => o.k === 'swap') ? 'm-' : `m-${game.cur.draft[t].i}-`);
    game.cur.draft.splice(t, 1);
    save(); render();
  };
  // Nothing is judged here: a wrong row is only found by סיימתי.
  const nextStep = () => {
    if (!filled()) return;
    const { cur } = game, cols = board(puzzle())[0].length;
    const rows = Object.fromEntries(changed(cur.draft).map(i => [i, Array.from({ length: cols }, (_, j) => cur.cells[`m-${i}-${j}`])]));
    if (big(Object.values(rows).map(r => r.map(M.parse)))) return say('המספרים גדולים מדי.');
    cur.steps.push({ ops: cur.draft, rows });
    cur.draft = []; cur.shown = false; clearCells('m-');
    save(); render();
  };
  const stepBack = () => {
    const { cur } = game, x = cur.steps.pop();
    clearCells('m-'); cur.draft = []; cur.shown = false;
    if (x && cur.mode === 'manual') {
      cur.draft = x.ops;
      for (const [i, r] of Object.entries(x.rows || {})) r.forEach((t, j) => { cur.cells[`m-${i}-${j}`] = t; });
    }
    save(); render();
  };

  /* ---------- Solution space ---------- */
  // Written as x = p + t·v + s·w. A homogeneous system has no p.
  const parts = (p, params) => [...(p.type === 'reduce' ? ['p'] : []), ...['t', 's'].slice(0, params)];
  // fill(part, row) returns the HTML of one entry.
  const spaceForm = (p, params, fill) => {
    if (params === 'none') return '<p class="flat">אין פתרון</p>';
    const list = parts(p, params), rows = Array.from({ length: p.unknowns }, (_, r) => r);
    if (!list.length) return '<p class="flat"><bdi dir="ltr">x = 0</bdi></p>';
    return `<div class="space"><div class="mx vec">${rows.map(r => `<b>x${'₁₂₃₄'[r]}</b>`).join('')}</div><span>=</span>${list.map((part, i) =>
      `${part === 'p' ? '' : `<span>${i ? '+ ' : ''}${part}</span>`}<div class="mx vec">${rows.map(r => fill(part, r, i)).join('')}</div>`).join('')}</div>`;
  };
  const PART = { p: 'הפתרון הפרטי', t: 'הווקטור של t', s: 'הווקטור של s' };
  const spacePanel = p => {
    const { params } = game.cur;
    return `<section class="panel"><p><b>כמה פרמטרים יש בפתרון?</b></p>
      <div class="free">${[...(p.type === 'reduce' ? ['none'] : []), 0, 1, 2].map(k =>
        `<button type="button" data-params="${k}" aria-pressed="${params === k}">${k === 'none' ? 'אין פתרון' : k}</button>`).join('')}</div>
      ${params === null ? '' : spaceForm(p, params, (part, r, c) => input(`v-${part}-${r}`, r, c, `${PART[part]}, x${r + 1}`))}</section>`;
  };
  // The typed columns, as {part: vector}.
  const typed = p => Object.fromEntries(parts(p, game.cur.params).map(part =>
    [part, Array.from({ length: p.unknowns }, (_, r) => M.parse(game.cur.cells[`v-${part}-${r}`] || ''))]));
  // Any correct way to write the solutions is accepted, so each column is judged as a whole.
  const judge = p => {
    const columns = typed(p), seen = [];
    return Object.fromEntries(Object.entries(columns).map(([part, x]) => {
      if (x.some(v => !v)) return [part, false];
      if (part === 'p') return [part, M.satisfies(p.matrix, p.unknowns, x)];
      const good = M.satisfies(p.matrix, p.unknowns, x, true) && M.rref([...seen, x]).rank === seen.length + 1;
      if (good) seen.push(x);
      return [part, good];
    }));
  };

  /* ---------- סיימתי: nothing is judged before this ---------- */
  const answerBoard = p => `${matrix(p.a)}<span>·</span>${matrix(p.b)}<div class="new"><span>=</span>${inputs('cell', p.answer.length, p.answer[0].length)}</div>`;
  const fields = () => [...app.querySelectorAll('.mx input')];
  const paint = marks => fields().forEach(e => { e.className = marks[e.id] || ''; });
  // marks: colours of the typed cells by id, where the answer was typed. The daily round takes one
  // answer, so a wrong one ends the puzzle without points. In training it can be corrected.
  const wrong = (text, marks) => {
    const { cur } = game;
    cur.errors++; cur.shown = true;
    if (!game.practice) { cur.fault = text; cur.marks = marks; return finish('missed'); }
    save(); render(); paint(marks || {}); say(text);
    const first = fields().find(e => e.className && e.className !== 'ok');
    if (first) first.focus({ preventScroll: true });
  };
  const filled = () => {
    const bad = fields().find(e => !M.parse(e.value));
    if (!bad) return true;
    bad.focus();
    say(bad.value ? 'יש תא שאינו מספר.' : 'יש עוד תאים ריקים.');
    return false;
  };

  // Checks the typed entries against the answer; without one (no inverse) they are all wrong.
  const compare = want => {
    const marks = Object.fromEntries(fields().map((e, i) => { const v = M.parse(e.value); return [e.id, !want ? 'bad' : M.eq(v, want[i]) ? 'ok' : M.eq(v, M.neg(want[i])) ? 'sign' : 'bad']; }));
    if (Object.values(marks).every(c => c === 'ok')) finish(); else wrong('התאים המסומנים לא נכונים.', marks);
  };
  // Is F the canonical form of this puzzle's matrix? Where there is no solution, reducing the
  // coefficients is enough, so the constants beside them may differ.
  const isFinal = (p, F) => {
    const n = width(p), { R, rank } = M.rref(board(p), n), cut = A => A.map(r => r.slice(0, n));
    if (!M.eqM(cut(F), cut(R))) return false;
    if (p.type === 'invert') return !!p.answer && M.eqM(F, R);
    return M.solve(p.matrix, n) ? M.eqM(F, R) : F.slice(rank).some(r => r[n].n);
  };

  const checkInverse = p => {
    if (game.cur.mode === 'paper') { if (filled()) compare(p.answer && p.answer.flat()); return; }
    if (isFinal(p, current(p))) return finish();
    const bad = mistake(p);
    // In training the answer is not given away: there may be no inverse at all.
    wrong(bad ? `יש טעות חישוב בצעד ${bad.step}.` : p.answer || game.practice ? 'בצד שמאל צריכה להיות מטריצת היחידה.' : 'למטריצה הזאת אין הופכית.', {});
  };
  const checkSystem = p => {
    const { params, mode } = game.cur, paper = mode === 'paper';
    if (params === null) return say('בחרו קודם כמה פרמטרים יש בפתרון.');
    if (!filled()) return;
    const truth = M.solve(p.matrix, p.unknowns), count = params === (truth ? truth.basis.length : 'none');
    const marks = count && truth ? judge(p) : {}, right = count && Object.values(marks).every(Boolean);
    const F = paper ? paperMatrix(p) : current(p), final = isFinal(p, F), bad = mistake(p);
    if (right && final) return finish();
    const text = [final ? '' : paper ? 'המטריצה הסופית לא נכונה.' : bad ? `יש טעות חישוב בצעד ${bad.step}.` : 'המטריצה לא בצורה קנונית.',
      right ? 'מרחב הפתרונות נכון.' : count ? 'הווקטורים המסומנים לא נכונים.' : 'מספר הפרמטרים לא נכון.'].join(' ').trim();
    const { R } = M.rref(p.matrix, p.unknowns);
    wrong(text, Object.fromEntries(fields().map(({ id }) => {
      const [kind, a, b] = id.split('-');
      // Without a solution the constants have more than one right value, so they are not marked.
      const good = kind === 'v' ? !!marks[a] : final || (truth || +b < p.unknowns ? M.eq(F[a][b], R[a][b]) : undefined);
      return [id, good === undefined ? '' : good ? 'ok' : 'bad'];
    })));
  };
  const check = () => {
    const p = puzzle();
    if (isSystem(p)) checkSystem(p);
    else if (p.type === 'invert') checkInverse(p);
    else if (filled()) compare(p.answer.flat());
  };
  const noInverse = () => (puzzle().answer ? wrong('למטריצה הזאת יש הופכית.') : finish());

  // Fills the first wrong or empty row of a typed matrix. Returns its index, or -1.
  const fillRow = (prefix, want, single) => {
    const { cells } = game.cur, off = (x, i, j) => { const v = M.parse(cells[`${prefix}-${i}-${j}`] || ''); return !v || !M.eq(v, x); };
    for (const [i, r] of want.entries()) {
      if (!r) continue;
      const j = r.findIndex((x, t) => off(x, i, t));
      if (j < 0) continue;
      r.forEach((x, t) => { if (!single || t === j) cells[`${prefix}-${i}-${t}`] = M.fmt(x); });
      return i;
    }
    return -1;
  };
  const spaceHint = p => {
    const { cur } = game, truth = M.solve(p.matrix, p.unknowns), count = truth ? truth.basis.length : 'none';
    if (cur.params !== count) return truth ? `מספר הפרמטרים הוא ${count}.` : 'למערכת אין פתרון.';
    const part = truth && Object.entries(judge(p)).find(([, good]) => !good);
    if (!part) return 'מה שכתבתם נכון.';
    (part[0] === 'p' ? truth.point : truth.basis['ts'.indexOf(part[0])]).forEach((x, r) => { cur.cells[`v-${part[0]}-${r}`] = M.fmt(x); });
    return `מילאנו את ${PART[part[0]]}.`;
  };
  const hintText = p => {
    const { cur } = game, filledRow = i => `מילאנו את שורה ${i + 1}.`;
    if (!isRows(p)) { const i = fillRow('cell', p.answer, true); return i < 0 ? 'כל התאים נכונים.' : `מילאנו תא בשורה ${i + 1}.`; }
    if (cur.mode === 'paper') {
      if (p.type === 'invert' && !p.answer) return 'הדטרמיננטה היא 0.';
      const F = paperMatrix(p), done = isSystem(p) && F.flat().every(Boolean) && isFinal(p, F);
      const i = done ? -1 : fillRow('f', p.answer || M.rref(p.matrix, p.unknowns).R);
      return i >= 0 ? filledRow(i) : isSystem(p) ? spaceHint(p) : 'מה שכתבתם נכון.';
    }
    if (cur.stage === 'space') return spaceHint(p);
    if (cur.mode === 'manual') {
      const bad = mistake(p);
      if (bad) return `יש טעות חישוב בצעד ${bad.step}.`;
      if (cur.draft.length) {
        const exact = follow(current(p), cur.draft), rows = changed(cur.draft), i = fillRow('m', exact.map((r, t) => rows.includes(t) && r));
        return i < 0 ? 'החישוב נכון.' : filledRow(i);
      }
    }
    const op = M.rref(current(p), width(p)).ops[0];
    return op ? `נסו ${ltr(formula({ ...op, c: op.c && M.fmt(op.c) }))}` : 'אין מה לדרג יותר.';
  };
  const hint = () => {
    if (!bank.hints || game.duel) return;
    const text = hintText(puzzle());
    game.cur.hints++;
    setBank({ ...bank, hints: bank.hints - 1 });
    save(); render(); say(`רמז: ${text}`, false);
  };

  /* ---------- Views ---------- */
  const steps = () => (puzzles.length < 2 ? '' : `<ol class="steps">${puzzles.map((p, i) => {
    const s = game.splits[i], now = i === index();
    return `<li class="${s ? 'q' + quality(s) : now ? 'now' : ''}"${now ? ' aria-current="step"' : ''}>${NAMES[p.type]}</li>`;
  }).join('')}</ol>`);

  const solvedBoard = (p, s) => {
    const done = () => 'done';
    if (p.type === 'multiply') return `${matrix(p.a)}<span>·</span>${matrix(p.b)}<div class="new"><span>=</span>${matrix(p.answer, done)}</div>`;
    if (p.type === 'invert') return p.answer ? matrix(M.rref(M.augment(p.matrix), width(p)).R, done, width(p)) : matrix(M.augment(p.matrix), undefined, width(p));
    const truth = M.solve(p.matrix, p.unknowns);
    // The player's own way of writing the solutions, if it was right.
    const own = !isRight(s) || !truth ? truth && { p: truth.point, t: truth.basis[0], s: truth.basis[1] } : typed(p);
    return `${matrix(!isRight(s) ? M.rref(p.matrix).R : s.mode === 'paper' ? paperMatrix(p) : current(p), done, width(p))}
      <div class="new">${spaceForm(p, truth ? truth.basis.length : 'none', (part, r) => cell(own[part][r], 'done'))}</div>`;
  };
  const why = p => {
    if (isSystem(p) && !M.solve(p.matrix, p.unknowns)) return 'יש שורה שכל המקדמים בה 0 והאיבר החופשי שונה מ־0.';
    if (p.type === 'homogeneous' && !M.solve(p.matrix, p.unknowns).basis.length) return 'יש רק הפתרון הטריוויאלי.';
    if (p.type === 'invert') return p.answer ? `בצד ימין: ${ltr('A⁻¹')}` : 'הדטרמיננטה היא 0, ולכן אין הופכית.';
    return '';
  };

  // The puzzle as the player works on it.
  const work = (p, reducing) => {
    const { mode } = game.cur, manual = mode === 'manual';
    return !isRows(p) ? answerBoard(p) : mode === 'paper' ? paperBoard(p) : manual && reducing ? manualBoard(p) : (manual ? past(p) : '') + rowsBoard(p, reducing);
  };
  // After a wrong answer in the daily round: what was wrong, the player's answer, and the right one.
  const missedView = (p, s, head, onward) => {
    const { fault, marks, mode } = game.cur;
    app.classList.toggle('broad', isRows(p) && mode !== 'computer');
    app.innerHTML = `${head}</section><div class="solved lost" role="status"><strong>לא נכון</strong><p>${fault} אין נקודות על החידה הזאת.</p>${onward}</div>
      ${marks ? `<h3>התשובה שלכם</h3><div class="board">${work(p, false)}</div>${isSystem(p) ? spacePanel(p) : ''}` : ''}
      <h3>הפתרון הנכון</h3><div class="board">${solvedBoard(p, s)}</div>${why(p) ? `<p class="solved">${why(p)}</p>` : ''}`;
    fields().forEach(e => { e.value = game.cur.cells[e.id] || ''; e.readOnly = true; e.tabIndex = -1; });
    app.querySelectorAll('.free button').forEach(b => { b.disabled = true; });
    paint(marks || {});
  };

  const playView = () => {
    const p = puzzle(), head = `${steps()}<section class="task"><h2>${NAMES[p.type]}</h2>${game.duel ? `<p>1V1 מול ${nick(match.foe)}, ${MODES[game.cur.mode]}</p>` : ''}`;
    if (game.phase === 'solved') {
      const s = game.splits[game.splits.length - 1], last = game.splits.length === puzzles.length;
      const onward = `<button type="button" class="main play" id="next">${last ? 'לתוצאות' : 'לחידה הבאה'}</button>
        ${last ? '' : '<p class="note">השעון עצר. הוא ימשיך עם החידה הבאה.</p>'}`;
      if (s.missed) missedView(p, s, head, onward);
      else app.innerHTML = `${head}</section><div class="board">${solvedBoard(p, s)}</div>
        <div class="solved" role="status"><strong>${s.gaveUp ? 'זה הפתרון' : `נפתר תוך <bdi dir="ltr">${time(s.ms)}</bdi>`}</strong>${why(p) ? `<p>${why(p)}</p>` : ''}
        ${onward}</div>`;
      return $('next').focus({ preventScroll: true });
    }
    const { cur } = game, { mode } = cur, system = isSystem(p), rows = isRows(p);
    const paper = rows && mode === 'paper', manual = rows && mode === 'manual';
    const reducing = rows && !paper && cur.stage === 'rows', space = system && (paper || !reducing);
    const filling = reducing && manual && cur.draft.length > 0 && !ui.adding; // typing the next matrix
    const button = (id, text, cls = 'line') => `<button type="button" class="${cls}" id="${id}">${text}</button>`;
    const acts = filling ? button('next-step', 'לצעד הבא', 'main')
      : ui.adding ? ''
      : reducing && system ? button('to-space', 'למרחב הפתרונות', 'main')
      : button('check', 'סיימתי', 'main') + (rows && !system ? button('none', 'אין הופכית') : space && !paper ? button('to-rows', 'חזרה לדירוג') : '');
    app.classList.toggle('broad', manual || paper);
    app.innerHTML = `${head}
        ${rows && game.practice && !game.duel ? `<div class="modes" role="group" aria-label="איך פותרים">${Object.entries(MODES).map(([k, t]) => `<button type="button" data-mode="${k}" aria-pressed="${mode === k}">${t}</button>`).join('')}</div>` : ''}
        <p>${TASKS[p.type]}${rows ? ` ${HOW[mode]}` : ''}</p></section>
      <div class="board">${work(p, reducing)}</div>
      ${reducing && !filling ? panel() : ''}${space ? spacePanel(p) : ''}
      <p class="say" id="say" role="status"></p>
      <div class="acts">${acts}</div>
      ${!game.practice && acts.includes('id="check"') ? '<p class="note once">יש תשובה אחת לכל חידה. אחרי ״סיימתי״ אי אפשר לתקן.</p>' : ''}
      ${game.duel ? `<p class="note once" id="foe" role="status">${foeText()}</p>` : ''}
      <div class="foot">${bank.hints && !game.duel ? `<button type="button" class="quiet" id="hint">רמז (${bank.hints})</button>` : ''}<button type="button" class="quiet" id="giveup">ויתור והצגת הפתרון</button></div>`;
    if ($('formula')) preview();
    if ($('factor')) $('factor').value = ui.c;
    fields().forEach(e => { e.value = cur.cells[e.id] || ''; });
    if ($('factor') || fields().length) app.querySelector('.foot').insertAdjacentHTML('beforebegin', pad());
    const first = $('factor') || fields().find(e => !e.value);
    if (first) first.focus({ preventScroll: true });
  };

  const prize = r => [r.points ? `${num(r.points)} נק׳` : '', r.hints ? (r.hints === 1 ? 'רמז' : `${r.hints} רמזים`) : '',
    r.freezes ? (r.freezes === 1 ? 'הקפאת רצף' : `${r.freezes} הקפאות רצף`) : '',
    r.item ? `${W.item(r.item).kind === 'skin' ? 'עיצוב' : 'סימני'} ${W.item(r.item).name}` : ''].filter(Boolean).join(' + ');
  // The avatar shows the streak. It sleeps when there is none, and waits until today's round is done.
  const outfit = (streak = W.alive(bank, today())) => ({ ...bank, streak });
  const mood = () => (!W.alive(bank, today()) ? 'asleep' : bank.last >= today() ? 'happy' : 'waiting');
  const avatar = (look = outfit(), how = mood()) => V.draw(look, { mood: how, label: `אווטאר: ${how === 'asleep' ? 'ישן' : V.stage(look.streak).name}, רצף של ${look.streak}` });
  const grown = days => V.STAGES.some(x => x.days === days);
  const daysText = n => (n === 1 ? 'עוד יום אחד' : `עוד ${n} ימים`);
  const nextPrize = () => {
    const streak = W.alive(bank, today()), r = W.REWARDS.find(x => x.days > streak);
    return r ? `<p class="note">${daysText(r.days - streak)} ברצף: ${prize(r)}${grown(r.days) ? ', והאווטאר גדל' : ''}</p>` : '';
  };
  const petBox = () => {
    const streak = W.alive(bank, today()), how = mood();
    const text = how === 'asleep' ? `<b>${bank.played ? 'הרצף נגמר, והאווטאר נרדם' : 'האווטאר שלכם עוד ישן'}</b><span>הוא מתעורר כשמסיימים את הסיבוב היומי עם תשובה נכונה אחת לפחות.</span>`
      : `<b>${V.stage(streak).name}, ${streak === 1 ? 'יום אחד' : `${streak} ימים`} ברצף</b><span>${how === 'happy' ? 'הסיבוב של היום מאחוריכם. נתראה מחר.' : 'מחכה לסיבוב של היום, כדי שהרצף לא ייגמר.'}</span>`;
    return `<div class="pet"><button type="button" id="to-avatar" aria-label="להלבשת האווטאר">${avatar()}</button><div>${text}<button type="button" class="quiet" data-shelf="avatar">להלביש ולצבוע</button></div></div>`;
  };
  const statsBox = () => (!bank.played ? '' : `<div class="stats">${[[bank.best === null ? '–' : time(bank.best), 'שיא'], [W.alive(bank, today()), 'רצף ימים'], [bank.longest, 'רצף שיא'], [bank.played, 'סיבובים']].map(([v, t]) =>
    `<div><b>${v}</b><span>${t}</span></div>`).join('')}</div>`);

  const homeView = () => {
    const g = daily(), date = new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
    const running = g && g.phase !== 'done';
    app.innerHTML = `<h1 class="mx hero" aria-label="Matrixle">${[...'MATRIXLE'].map((c, i) => `<span class="${['b', '', 'g', '', '', 'y', '', 'g'][i]}" aria-hidden="true">${c}</span>`).join('')}</h1>
      <div><p class="day">סיבוב ${today()}, ${date}</p>
      ${bank.played ? '' : '<p class="what">ארבע חידות מטריצות על זמן: דירוג, מערכת הומוגנית, כפל והופכית. מחר יהיו חדשות.</p>'}</div>
      ${petBox()}
      <button type="button" class="main play" id="play">${running ? 'המשך' : g ? 'לתוצאות של היום' : 'Play'}</button>
      ${running && g.phase === 'play' ? '<p class="note">התחלתם כבר היום, והשעון עדיין רץ.</p>' : ''}
      <div class="ends">${A.available ? `<button type="button" class="line" id="to-duel">${match ? 'חזרה ל־1V1' : '1V1'}</button>` : ''}<button type="button" class="line" id="to-hard">תרגילי אימון</button><button type="button" class="line" id="to-learn">למידה</button><button type="button" class="line" id="to-shop">חנות ופרסים</button></div>
      ${statsBox()}${nextPrize()}${accountBox()}`;
    if ($('who')) $('who').textContent = who.name;
    $('play').onclick = () => {
      const saved = daily();
      if (!saved) { view = 'choose'; render(); return scrollTo(0, 0); }
      load(saved); view = saved.phase === 'done' ? 'results' : 'play'; render();
    };
  };

  // The way of solving is chosen before the daily round, before the clock starts, and is kept to its end.
  const chooseView = () => {
    app.innerHTML = `<section class="total"><h2>איך פותרים היום?</h2><p>הבחירה היא לכל האתגר, ואי אפשר להחליף באמצע. השעון מתחיל מיד אחרי הבחירה.</p><p>לכל חידה יש תשובה אחת. אם טועים, אין עליה נקודות וממשיכים לחידה הבאה.</p></section>
      <div class="ways">${Object.entries(MODES).map(([k, t]) => `<button type="button" data-choose="${k}"><b>${t}</b><span>${HOW[k]}</span><small>הנקודות מחושבות מתוך ${W.LIMITS[k] / 60} דקות</small></button>`).join('')}</div>
      <p class="note">בכפל מטריצות תמיד מחשבים לבד.</p>`;
  };

  const splitNote = (s, p) => [s.missed ? 'תשובה לא נכונה' : s.gaveUp ? 'ויתור' : s.errors === 1 ? 'טעות אחת' : s.errors ? `${s.errors} טעויות` : 'בלי טעויות',
    isRows(p) && isRight(s) ? (s.mode === 'paper' ? MODES.paper : `${s.mode ? `${MODES[s.mode]}, ` : ''}${s.ops} פעולות שורה`) : '',
    s.hints === 1 ? 'רמז אחד' : s.hints ? `${s.hints} רמזים` : ''].filter(Boolean).join(', ');
  const resultText = () => `Matrixle #${game.day}, ${MODES[game.mode]}\n⏱ ${time(total())}  ${game.splits.map(s => W.item(bank.marks).marks[quality(s)]).join('')}${game.award ? `\n${num(game.award.earned)} נק׳, רצף ${game.award.streak}` : ''}\n${location.href.split(/[?#]/)[0]}`;

  const awardBox = a => {
    if (!a) return '';
    const r = W.REWARDS.find(x => x.days === a.reward);
    const pet = `<div class="stand">${avatar(outfit(a.streak), a.streak ? 'happy' : 'asleep')}</div>${a.streak && grown(a.streak) ? `<p class="prize first">${a.streak === 1 ? 'האווטאר התעורר!' : `האווטאר גדל: ${V.stage(a.streak).name}`}</p>` : ''}`;
    return `<section class="award">${pet}${a.earned
      ? `<b>+${num(a.earned)}</b><p>נקודות</p><div class="sum" dir="ltr"><span><b>${num(a.limit || W.LIMITS.computer)} − ${num(a.seconds)}</b><small dir="rtl">שניות שנשארו</small></span><i>×</i><span><b>${a.correct}</b><small>תשובות נכונות</small></span><i>×</i><span><b>${a.streak}</b><small>ימי רצף</small></span></div>`
      : `<p>${a.correct ? `עברו ${(a.limit || W.LIMITS.computer) / 60} דקות, ולכן אין נקודות הפעם. הרצף נשמר.` : 'בלי תשובה נכונה אין נקודות, והרצף מתאפס.'}</p>`}
      ${a.frozen ? '<p>הקפאת רצף הצילה את הרצף שלכם.</p>' : ''}
      ${r ? `<p class="prize">פרס על ${r.days} ימים ברצף: ${prize(r)}</p>` : ''}</section>`;
  };

  // One screen for training: what to practise, how hard, and what it pays.
  const levelName = id => W.LEVELS.find(x => x.id === id).name;
  const kindName = k => (k === 'all' ? 'כל הארבע' : NAMES[k]);
  const hardView = () => {
    const { kind, level } = bank.drill, best = id => W.drillPoints(0, id);
    const about = { easy: 'מטריצות קטנות: 2 משוואות, הופכית 2×2.', medium: 'כמו בסיבוב היומי: 3 משוואות, הופכית 3×3.', hard: '4 משוואות ב־4 נעלמים, מספרים גדולים, הופכית עם שברים.' };
    app.innerHTML = `<section class="total"><h2>תרגילי אימון</h2><p>מתאמנים כמה שרוצים, מחוץ לסיבוב היומי. הנקודות נמוכות יותר ולא תלויות ברצף.</p></section>
      <section><h3>איזה תרגיל?</h3><div class="choices">${[...P.TYPES, 'all'].map(k => `<button type="button" data-drill="${k}" aria-pressed="${kind === k}">${kindName(k)}</button>`).join('')}</div></section>
      <section><h3>איזו רמה?</h3><div class="choices levels">${W.LEVELS.map(x => `<button type="button" data-level="${x.id}" aria-pressed="${level === x.id}"><b>${x.name}</b><small>עד ${best(x.id)} נק׳</small></button>`).join('')}</div>
        <p class="note">${about[level]} על כל תרגיל שנפתר מקבלים 1,200 פחות הזמן בשניות, חלקי ${W.LEVELS.find(x => x.id === level).divide}.</p></section>
      <button type="button" class="main play" id="drill">Play</button>`;
    $('drill').onclick = startDrill;
  };

  const resultsView = () => {
    const solved = game.splits.filter(isRight).length, all = puzzles.length, full = solved === all, drill = game.practice;
    app.innerHTML = `<section class="total"><h2>${drill ? `תרגיל אימון, רמה ${levelName(game.level)}` : `סיבוב ${game.day}, ${MODES[game.mode]}`}</h2><b>${time(total())}</b>
      <p>${all === 1 ? (full ? 'התרגיל נפתר.' : 'הפעם ויתרתם.') : full ? 'כל ארבע החידות נפתרו.' : `נפתרו ${solved} מתוך ${all}${drill ? '.' : ', ולכן הזמן לא נכנס לשיא.'}`}</p></section>
      ${drill ? (game.award.earned ? `<section class="award"><b>+${num(game.award.earned)}</b><p>נקודות</p></section>` : '') : awardBox(game.award)}
      <ol class="splits">${puzzles.map((p, i) => { const s = game.splits[i]; return `<li><i class="q${quality(s)}"></i><span>${NAMES[p.type]}<small>${splitNote(s, p)}</small></span><b>${time(s.ms)}</b></li>`; }).join('')}</ol>
      <div class="ends">${drill
        ? '<button type="button" class="main" id="drill">עוד אחד כזה</button><button type="button" class="line" id="to-hard">בחירת תרגיל</button>'
        : '<button type="button" class="main" id="share">העתקת התוצאה</button><button type="button" class="line" id="to-shop">חנות ופרסים</button>'}</div>
      <p class="say" id="say" role="status"></p>
      ${drill ? '' : `${statsBox()}<div class="total">${nextPrize()}<p id="until"></p></div><div class="foot"><button type="button" class="quiet" id="to-hard">תרגילי אימון</button></div>`}`;
    if ($('drill')) { $('drill').onclick = startDrill; $('drill').focus({ preventScroll: true }); }
    if ($('share')) $('share').onclick = async () => {
      try { await navigator.clipboard.writeText(resultText()); say('התוצאה הועתקה. אפשר להדביק אותה בצ׳אט.', false); }
      catch { say('הדפדפן חסם את ההעתקה.'); }
    };
  };
  const goHome = () => { view = 'home'; render(); };

  // The shop has three shelves. The avatar's is divided again, by what is worn.
  const SHELVES = { avatar: 'אווטאר', goods: 'עזרים ועיצובים', prizes: 'פרסים' };
  const RACKS = { color: 'צבע', hat: 'כובעים', face: 'פנים', clothes: 'בגדים', hold: 'ביד' };
  let shelf = 'avatar', rack = 'color';
  const shopView = () => {
    const price = x => {
      const owned = x.kind !== 'use' && W.owns(bank, x);
      if (owned) return `<button type="button" class="line" data-use="${x.id}"${bank[x.kind] === x.id ? ' disabled' : ''}>${bank[x.kind] === x.id ? 'בשימוש' : 'בחירה'}</button>`;
      if (x.days) return `<span class="note">פרס על ${x.days} ימים ברצף</span>`;
      if (x.max && bank[x.id] >= x.max) return '<span class="note">יש לכם את המקסימום</span>';
      return `<button type="button" class="main" data-buy="${x.id}"${W.canBuy(bank, x) ? '' : ' disabled'} aria-label="קניית ${x.name} ב־${num(x.price)} נקודות">${num(x.price)} נק׳</button>`;
    };
    const kind = k => W.ITEMS.filter(x => x.kind === k), streak = W.alive(bank, today());
    const choice = (name, all, now) => Object.entries(all).map(([k, t]) => `<button type="button" data-${name}="${k}" aria-pressed="${k === now}">${t}</button>`).join('');
    const shelves = {
      avatar: () => `<div class="stand">${avatar()}</div><p class="note once">${streak ? `${V.stage(streak).name}, רצף של ${streak}. ` : ''}${V.STAGES.find(x => x.days > streak) ? `האווטאר גדל ברצף של ${V.STAGES.filter(x => x.days > Math.max(1, streak)).map(x => x.days).join(', ').replace(/, (\d+)$/, ' ו־$1')} ימים.` : 'הגעתם לשלב הכי גבוה.'}</p>
      <p class="say" id="say" role="status"></p>
      <div class="modes racks" role="group" aria-label="מה לובשים">${choice('rack', RACKS, rack)}</div>
      <ul class="skins wear">${kind(rack).map(x => `<li>${V.draw({ ...bank, [rack]: x.id }, { plain: true, mood: 'happy' })}<b>${x.name}</b>${price(x)}</li>`).join('')}</ul>`,
      goods: () => `<p class="say" id="say" role="status"></p>
      <section><h3>עזרים</h3><ul class="goods">${kind('use').map(x => `<li><span><b>${x.name}</b><small>${x.text} יש לכם ${bank[x.id]}.</small></span>${price(x)}</li>`).join('')}</ul></section>
      <section><h3>עיצובים</h3><ul class="skins">${kind('skin').map(x => `<li><div class="swatch" data-skin="${x.id}" aria-hidden="true"><div class="mx"><span>1</span><span class="done">0</span><span class="to">−3</span><span>7</span></div></div><b>${x.name}</b>${price(x)}</li>`).join('')}</ul></section>
      <section><h3>סימנים לתוצאה שמשתפים</h3><ul class="goods">${kind('marks').map(x => `<li><span><b>${x.name}</b> ${x.marks.join('')}</span>${price(x)}</li>`).join('')}</ul></section>`,
      prizes: () => `<section><h3>פרסים על רצף ימים</h3><ol class="goods track">${W.REWARDS.map(r => `<li class="${streak >= r.days ? 'got' : ''}"><b class="days">${r.days}</b><span>${prize(r)}${grown(r.days) ? `<small>האווטאר: ${V.stage(r.days).name}</small>` : ''}</span><span class="note">${streak >= r.days ? 'הושג ברצף הזה' : daysText(r.days - streak)}</span></li>`).join('')}</ol>
      <p class="note">הרצף גדל בכל יום שבו מסיימים את הסיבוב היומי עם תשובה נכונה אחת לפחות.</p></section>`,
    };
    app.innerHTML = `<section class="total"><h2>חנות ופרסים</h2><b>${num(bank.points)}</b><p>נקודות. צוברים אותן באתגר היומי: השניות שנשארו × תשובות נכונות × ימי רצף. גם תרגילי אימון מוסיפים קצת.</p></section>
      <div class="tabs" role="group" aria-label="מדפים">${choice('shelf', SHELVES, shelf)}</div>
      ${shelves[shelf]()}
      <button type="button" class="line" id="home">לעמוד הראשי</button>`;
    $('home').onclick = goHome;
  };
  const trade = (id, using) => {
    const x = W.item(id);
    if (using) setBank({ ...bank, [x.kind]: id });
    else { if (!W.canBuy(bank, x)) return; setBank(W.buy(bank, id)); }
    const y = scrollY;
    render(); scrollTo(0, y);
    say(using ? `${x.name}: בשימוש.` : `קניתם: ${x.name}.`, false);
  };

  const tick = () => {
    if (view === 'play') clock.textContent = time(total());
    const until = $('until');
    if (until) {
      const now = new Date();
      if (today() !== game.day) { until.textContent = 'הסיבוב החדש כבר מחכה בעמוד הראשי.'; return; }
      const left = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now;
      until.innerHTML = `הסיבוב הבא בעוד <bdi dir="ltr">${time(left)}</bdi>`;
    }
  };
  const render = () => {
    app.className = view;
    clock.hidden = view !== 'play'; wallet.hidden = view === 'play'; notice();
    ({ home: homeView, play: playView, results: resultsView, shop: shopView, hard: hardView, choose: chooseView, account: accountView, duel: duelView, learn: learnView })[view]();
    tick();
  };

  /* ---------- 1V1 ---------- */
  // match: {host, id, side, foe, foeLook, state, at, mode, kind, seed, mine, theirs, unsent}, or null. host and
  //   id name the record on the server, mine and theirs are {ms, gaveUp, left} once known.
  let match = null, invites = [], due = 0, asking = false, active = Date.now(), closed = false, count = 0;
  const myLook = () => V.pack(outfit());
  const setMatch = m => { match = m; if (m) store.set('match', m); else { store.drop('match'); store.drop('duel'); } };
  // At sign-in and when the page opens: find a match in progress, and let others find this name.
  const meet = () => {
    match = who ? store.get('match') : null; invites = []; closed = false; due = 0;
    if (who && store.get('listed') !== who.name) { const user = who; D.announce(user).then(() => { if (who === user) store.set('listed', user.name); }, () => { /* tried again next time */ }); }
  };
  const inDuel = () => view === 'duel' || (view === 'play' && !!game.duel);
  const secs = ms => `${time(ms)}.${Math.floor(ms / 100) % 10}`;
  const foeText = () => (match && match.theirs ? (match.theirs.left ? `${nick(match.foe)} כבר לא במשחק. אפשר להמשיך לפתור.` : match.theirs.gaveUp ? `ויתור מהצד של ${nick(match.foe)}.` : `יש כבר פתרון מהצד של ${nick(match.foe)}: <bdi dir="ltr">${secs(match.theirs.ms)}</bdi>`) : '');

  // Brings what the server says into the match, and moves the page along.
  const take = d => {
    const before = JSON.stringify(match), other = d[match.side === 'host' ? 'guestResult' : 'hostResult'], g = d.state === 'playing' ? D.game(d.game) : null;
    let m = { ...match, state: d.state };
    const round = g && g.seed !== m.seed;
    if (round) m = { ...m, ...g, mine: null, theirs: null, unsent: false };
    m.theirs = D.result(other) || (d.state === 'left' && m.seed ? { ms: 0, gaveUp: false, left: true } : round ? null : m.theirs || null);
    m.foeLook = D.look(m.side === 'host' ? d.guestResult : d.game) || m.foeLook || '';
    if (JSON.stringify(m) === before) return;
    setMatch(m);
    if (round && inDuel() && !document.hidden) return countdown();
    if (view === 'duel' && !count) render();
    if ($('foe')) $('foe').innerHTML = foeText();
    notice();
  };
  const track = async () => {
    const m = match, d = await D.fetch(who, m.host, m.id);
    if (match === null || match.id !== m.id) return;
    if (!d || (m.at && Date.now() - m.at > 6 * 36e5)) { setMatch(null); flash = 'המשחק נסגר.'; if (inDuel()) { view = 'duel'; render(); } return; }
    take(d);
    if (match && match.unsent && match.mine) await send();
  };
  const send = async () => {
    const m = match, key = m.side === 'host' ? 'hostResult' : 'guestResult';
    const d = await D.change(who, m.host, m.id, x => ((D.game(x.game) || {}).seed === m.seed ? { [key]: JSON.stringify(m.mine) } : null));
    if (match && match.id === m.id && match.seed === m.seed) { setMatch({ ...match, unsent: false }); if (d) take(d); }
  };
  const report = result => { setMatch({ ...match, mine: { ...result, left: false, look: myLook() }, unsent: true }); send().catch(() => { /* track() sends it again */ }); };

  // Asks the server every so often, and only while someone is here: often in a match, less for
  // invitations. Stays out of the daily round.
  const beat = () => {
    if (!who || closed || asking || count || Date.now() < due || Date.now() - active > 10 * 60e3 || view === 'play' && !game.practice) return;
    if (match && match.state === 'invited' && !match.late && Date.now() - match.at > D.FRESH) { setMatch({ ...match, late: true }); if (view === 'duel') render(); }
    const live = match && !match.late && ['invited', 'accepted', 'playing'].includes(match.state), waiting = live && !(match.mine && match.theirs), own = live && (inDuel() || waiting);
    const user = who, pause = document.hidden ? 30e3 : !live || !inDuel() ? 15e3 : waiting ? 2500 : 5000;
    // Set before asking, so that whoever sets it to 0 meanwhile is heard.
    asking = true; due = Date.now() + pause;
    // Two players may invite each other, so invitations are also looked for while waiting for an answer.
    Promise.all([own && track(), (!own || match.state === 'invited') && D.incoming(user).then(list => { if (who === user) { invites = list; notice(); } })])
      .catch(e => { closed = e.code === 'denied' || e.code === 'signin'; due = Date.now() + (e.code === 'busy' ? 120e3 : pause * 2); })
      .then(() => { asking = false; });
  };

  // The line above the page: an invitation, or a match that is waiting for this player.
  const notice = () => {
    const el = $('notice'), daily = view === 'play' && !game.practice, call = invites[0];
    const ready = match && (!inDuel() || view === 'duel' && document.hidden) && !match.mine && (match.state === 'accepted' || match.state === 'playing');
    const html = daily || inDuel() && match && match.state !== 'invited' && !document.hidden ? '' : ready ? `<p>1V1 מול ${nick(match.foe)} מחכה לכם.</p><button type="button" class="main" data-act="back">למשחק</button>`
      : call ? `<p>הזמנה ל־1V1 מ־${nick(call.name)}</p><button type="button" class="main" data-act="join">להיכנס</button><button type="button" class="line" data-act="refuse">לא עכשיו</button>` : '';
    if (el.dataset.now !== html) { el.dataset.now = html; el.innerHTML = html; }
    el.hidden = !html;
    document.title = html ? '(1) Matrixle' : 'Matrixle';
  };
  const answer = async b => {
    if (b.dataset.act === 'back') return openDuel();
    const call = invites[0], user = who, join = b.dataset.act === 'join';
    if (!call) return;
    b.disabled = true;
    try {
      if (join && match) await quit();
      const d = await D.change(user, call.host, call.id, x => (x.state === 'invited' ? { state: join ? 'accepted' : 'declined', ...(join ? { guestResult: JSON.stringify({ look: myLook() }) } : {}) } : null));
      invites = invites.filter(x => x !== call);
      if (join && who === user) {
        if (d && d.state === 'accepted') setMatch({ host: call.host, id: call.id, side: 'guest', foe: call.name, foeLook: D.look(call.game), state: 'accepted', at: Date.now() });
        else flash = 'ההזמנה כבר לא בתוקף.';
        openDuel();
      }
    } catch { b.disabled = false; $('notice').querySelector('p').textContent = 'אין חיבור לשרת. נסו שוב.'; $('notice').dataset.now = ''; return; }
    notice();
  };

  let flash = '', typedFoe = ''; // a message to show once on the 1V1 screen
  const openDuel = () => {
    const saved = store.get('duel');
    // A puzzle that was already started goes on, with its clock.
    if (match && match.seed && !match.mine && saved && saved.duel === match.seed && saved.phase !== 'done') { load(saved); view = 'play'; }
    else view = 'duel';
    due = 0; render(); scrollTo(0, 0);
    if (view === 'duel' && match && match.state === 'playing' && !match.mine) countdown();
  };
  // Three seconds of warning, and then the same puzzle on both sides.
  const countdown = () => {
    if (count) return;
    const { seed } = match;
    count = 3; view = 'duel'; render(); scrollTo(0, 0);
    const down = setInterval(() => {
      if (!match || match.seed !== seed || view !== 'duel') { clearInterval(down); count = 0; return; }
      if (--count) return render();
      clearInterval(down);
      load({ v: 2, day: today(), practice: true, duel: seed, kind: match.kind, level: 'medium', seed, splits: [], cur: fresh(match.mode), phase: 'play' });
      view = 'play'; save(); render(); scrollTo(0, 0);
    }, 1000);
  };
  const sendInvite = async () => {
    const name = $('rival').value, b = $('invite'), user = who;
    if (!A.clean(name)) return say(PROBLEMS.name);
    b.disabled = true; say('רק רגע…', false);
    try { const m = await D.invite(user, name, myLook()); if (who !== user) return; typedFoe = ''; setMatch(m); due = 0; if (view === 'duel') render(); }
    catch (e) {
      if (!b.isConnected) return;
      b.disabled = false;
      say({ self: 'אי אפשר להזמין את עצמכם.', missing: 'לא מצאנו שחקן בשם הזה. אם יש לו חשבון, צריך להיכנס איתו לאתר פעם אחת ואז לנסות שוב.', denied: '1V1 עוד לא הופעל באתר.' }[e.code] || PROBLEMS[e.code] || 'משהו השתבש. נסו שוב.');
    }
  };
  const chooseMatch = async mode => {
    const m = match, game = { mode, kind: Math.random() < 0.5 ? 'reduce' : 'homogeneous', seed: `duel-${m.id}-${Date.now().toString(36)}` };
    app.querySelectorAll('[data-match]').forEach(b => { b.disabled = true; });
    try {
      const d = await D.change(who, m.host, m.id, x => (x.state === 'left' ? null : { state: 'playing', game: JSON.stringify({ ...game, look: myLook() }), hostResult: '', guestResult: '' }));
      if (match && match.id === m.id) { if (d) take(d); else await track(); }
    } catch { if (view === 'duel') { render(); say('אין חיבור לשרת. נסו שוב.'); } }
  };
  // Leaving tells the other player. A result that was not sent yet goes with it.
  const quit = async () => {
    const m = match, user = who;
    setMatch(null); count = 0;
    if (!m || m.state === 'declined' || m.state === 'left') return;
    try { await D.change(user, m.host, m.id, () => ({ state: m.state === 'invited' ? 'cancelled' : 'left', ...(m.unsent ? { [m.side === 'host' ? 'hostResult' : 'guestResult']: JSON.stringify(m.mine) } : {}) })); } catch { /* the other side sees no answer */ }
  };

  const duelView = () => {
    const head = (title, text) => `<section class="total"><h2>${title}</h2><p>${text}</p></section>`, out = (text = 'יציאה מהמשחק') => `<div class="foot"><button type="button" class="quiet" id="quit">${text}</button></div>`;
    const line = '<p class="say" id="say" role="status"></p>', m = match;
    const ways = () => `<div class="ways">${Object.entries(MODES).map(([k, t]) => `<button type="button" data-match="${k}"><b>${t}</b><span>${HOW[k]}</span></button>`).join('')}</div>`;
    if (!who) { app.innerHTML = `${head('1V1', 'שני שחקנים, אותה מטריצה. מי פותר מהר יותר?')}<p class="note once">כדי להזמין ולקבל הזמנות צריך חשבון.</p><button type="button" class="main play" id="to-account">הרשמה או כניסה</button>`; return; }
    if (!m) {
      app.innerHTML = `${head('1V1', 'שני שחקנים, אותה מטריצה. מי פותר מהר יותר? אין כאן נקודות.')}
        <form class="panel entry" id="inviting"><label for="rival">את מי מזמינים?</label><input id="rival" dir="auto" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="${A.NAME_MAX}" placeholder="שם משתמש">
        ${line}<button class="main" id="invite">שליחת הזמנה</button></form>
        <p class="note once">ההזמנה מופיעה בצד השני כשהאתר פתוח שם.</p>`;
      $('rival').value = typedFoe; $('rival').focus({ preventScroll: true });
      if (flash) { say(flash); flash = ''; }
      return;
    }
    const foe = nick(m.foe);
    // Both avatars. good and foeGood: whether each one is happy.
    const versus = (good = true, foeGood = true) => { const theirs = V.unpack(m.foeLook), how = ok => (ok ? 'happy' : 'waiting'); return `<div class="versus"><div>${avatar(outfit(), how(good))}<b>אתם</b></div><i>VS</i><div>${avatar(theirs, how(foeGood))}${foe}</div></div>`; };
    if (count) { app.innerHTML = `${versus()}<section class="total"><h2>1V1 מול ${foe}</h2><p>${NAMES[m.kind]}, ${MODES[m.mode]}</p><b role="status">${count}</b></section>`; return; }
    if (m.state === 'invited') {
      const { late } = m;
      app.innerHTML = head(late ? 'אין תשובה' : 'ההזמנה נשלחה', late ? `לא הגיעה תשובה מ־${foe}.` : `מחכים לתשובה מ־${foe}. כשהאתר פתוח שם, ההזמנה מופיעה תוך כמה שניות.`) + (late ? '' : '<p class="wait" aria-hidden="true"><i></i><i></i><i></i></p>') + out(late ? 'הזמנה חדשה' : 'ביטול ההזמנה');
    } else if (m.state === 'declined' || m.state === 'cancelled') app.innerHTML = head('לא הפעם', `${m.state === 'declined' ? 'ההזמנה נדחתה מהצד של' : 'ההזמנה בוטלה מהצד של'} ${foe}.`) + out('הזמנה חדשה');
    else if (m.mine) {
      const row = (name, r) => `<li><i class="q${r ? (r.gaveUp || r.left ? 2 : 0) : ''}"></i><span>${name}</span><b dir="${r && !r.gaveUp && !r.left ? 'ltr' : 'rtl'}">${!r ? 'עוד באמצע' : r.left ? 'יציאה' : r.gaveUp ? 'ויתור' : secs(r.ms)}</b></li>`;
      const won = m.theirs && D.compare(m.mine, m.theirs), solved = r => !r.gaveUp && !r.left;
      const title = !m.theirs ? (solved(m.mine) ? 'סיימתם!' : 'ויתרתם') : won > 0 ? 'ניצחתם!' : won < 0 ? 'הפסדתם הפעם' : solved(m.mine) ? 'תיקו' : 'אף אחד לא פתר';
      app.innerHTML = `${m.theirs ? versus(won >= 0, won <= 0) : ''}${head(title, m.theirs ? `${NAMES[m.kind]}, ${MODES[m.mode]}` : `מחכים ל־${foe}.`)}
        <ol class="splits">${row('אתם', m.mine)}${row(foe, m.theirs)}</ol>
        ${!m.theirs ? '' : m.state === 'left' ? `<p class="note once">${foe} כבר לא במשחק.</p>` : m.side === 'host' ? `<section><h3>עוד משחק?</h3>${ways()}</section>` : `<p class="note once">עוד משחק? הבחירה אצל ${foe}, והמשחק יתחיל כאן לבד.</p>`}${line}${out(m.state === 'left' ? 'הזמנה חדשה' : undefined)}`;
    } else if (m.state === 'left') app.innerHTML = head('המשחק נגמר', `${foe} כבר לא במשחק.`) + out('הזמנה חדשה');
    else if (m.state === 'accepted') app.innerHTML = versus() + (m.side === 'host' ? head(`${foe} במשחק`, 'איך פותרים? הבחירה היא לשניכם, והשעון מתחיל אחרי שלוש שניות.') + ways() : head(`1V1 מול ${foe}`, `מחכים לבחירה של ${foe}: מחשב, ידני או דף ועט.`) + '<p class="wait" aria-hidden="true"><i></i><i></i><i></i></p>') + line + out();
    else app.innerHTML = head(`1V1 מול ${foe}`, 'רק רגע…') + out();
  };

  /* ---------- Lessons ---------- */
  const lessons = globalThis.MatrixLearn({ matrix, formula });
  let reading = null; // the open lesson, or null for the list
  const learnView = () => {
    if (reading === null) {
      app.innerHTML = `<section class="total"><h2>למידה</h2><p>מה זו מטריצה, איך פותרים, למה זה עובד וכמה פתרונות יש. בכל שיעור יש ציור שאפשר להפעיל ושאלה לסיום.</p></section><div class="ways">${lessons.menu()}</div>`;
      return;
    }
    const { drill } = lessons.LESSONS[reading], to = (i, text, cls) => (lessons.LESSONS[i] ? `<button type="button" class="${cls}" data-lesson="${i}">${text}</button>` : '');
    app.innerHTML = `<div class="crumb"><button type="button" class="quiet" id="to-learn">כל השיעורים</button><span>שיעור ${reading + 1} מתוך ${lessons.LESSONS.length}</span></div>${lessons.lesson(reading)}
      ${drill ? `<button type="button" class="line" data-drill="${drill}" data-level="easy">לתרגל: ${NAMES[drill]}</button>` : ''}
      <div class="ends">${to(reading - 1, 'לשיעור הקודם', 'line')}${to(reading + 1, 'לשיעור הבא', 'main') || '<button type="button" class="main" id="to-hard">לתרגילי אימון</button>'}</div>`;
  };
  const openLesson = i => { view = 'learn'; reading = i; render(); scrollTo(0, 0); };
  // Redraws only the figure that was pressed, and keeps the focus on the same button.
  const learnPress = code => {
    const id = lessons.press(code), box = id && app.querySelector(`[data-fig="${id}"]`);
    if (!box) return;
    if (id === 'quiz') box.outerHTML = lessons.redraw(id); else box.firstElementChild.innerHTML = lessons.redraw(id);
    const same = app.querySelector(`[data-learn="${code}"]`);
    if (same) same.focus({ preventScroll: true });
  };

  /* ---------- Events ---------- */
  let field = null; // the input the on-screen keypad types into
  app.addEventListener('focusin', e => { if (e.target.matches('.mx input, #factor')) { field = e.target; field.select(); } });
  app.addEventListener('input', e => {
    if (e.target.id === 'factor') { ui.c = e.target.value; preview(); return; }
    if (e.target.id === 'username') { typedName = e.target.value; return; }
    if (e.target.dataset.slide) { app.querySelector('.live').innerHTML = lessons.slide(e.target.dataset.slide, e.target.value); return; }
    if (!e.target.matches('.mx input')) return;
    e.target.className = '';
    game.cur.cells[e.target.id] = e.target.value; save();
  });
  app.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'account') submitAccount(); else if (e.target.id === 'inviting') sendInvite(); else apply(); });

  // Enter never checks an answer: after the last empty field it only moves to the finish button.
  const advance = () => {
    if (field.id === 'factor') return apply();
    const list = fields(), i = list.indexOf(field), empty = [...list.slice(i + 1), ...list.slice(0, i)].find(e => !e.value);
    (empty || $('check') || $('next-step')).focus();
  };
  // The keypad must not take focus away from the field.
  app.addEventListener('pointerdown', e => { if (e.target.closest('.pad')) e.preventDefault(); });
  const press = key => {
    if (!field || !field.isConnected) return;
    if (key === '⏎') return advance();
    // A field that was just entered is selected, and typing replaces it.
    const whole = field.value && field.selectionStart === 0 && field.selectionEnd === field.value.length;
    let v = field.value;
    if (key === '−') v = /^[-−]/.test(v) ? v.slice(1) : '−' + v;
    else if (key === '⌫') v = whole ? '' : v.slice(0, -1);
    else if (whole) v = key;
    else if (v.length < 9) v += key;
    field.value = v;
    field.setSelectionRange(v.length, v.length);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  };

  app.addEventListener('keydown', e => {
    if (!e.target.matches('.mx input')) return;
    if (e.key === 'Enter') { e.preventDefault(); return advance(); }
    const step = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[e.key];
    if (!step) return;
    const to = app.querySelector(`.mx input[data-r="${+e.target.dataset.r + step[0]}"][data-c="${+e.target.dataset.c + step[1]}"]`);
    if (to) { e.preventDefault(); to.focus(); }
  });

  app.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.key) return press(d.key);
    if (d.kind) { ui.k = d.kind; if (ui.i === ui.j) ui.j = ui.i ? 0 : 1; return render(); }
    if (d.pick) {
      const row = +d.row;
      if (d.pick === 'i' && row === ui.j) ui.j = ui.i !== row ? ui.i : +!row;
      ui[d.pick] = row;
      return render();
    }
    if (d.learn) return learnPress(d.learn);
    if (d.lesson) return openLesson(+d.lesson);
    if (d.match) return chooseMatch(d.match);
    if (b.id === 'to-duel') return openDuel();
    if (b.id === 'quit') { b.disabled = true; return quit().then(openDuel); }
    if (b.id === 'to-learn') { view = 'learn'; reading = null; render(); return scrollTo(0, 0); }
    if (d.mode && game.practice && !game.duel) {
      setBank({ ...bank, mode: d.mode });
      game.cur.mode = d.mode; ui.adding = false; save();
      return render();
    }
    if (d.drop) return dropOp(+d.drop);
    if (d.drill || d.level) {
      const from = view;
      setBank({ ...bank, drill: { ...bank.drill, ...(d.drill ? { kind: d.drill } : {}), ...(d.level ? { level: d.level } : {}) } });
      view = 'hard'; render();
      return from === 'hard' ? undefined : scrollTo(0, 0);
    }
    if (b.id === 'add-more' || b.id === 'stop-adding') { ui.adding = b.id === 'add-more'; return render(); }
    if (b.id === 'next-step') return nextStep();
    if (b.id === 'to-hard') { view = 'hard'; render(); return scrollTo(0, 0); }
    if (d.params) { game.cur.params = d.params === 'none' ? 'none' : +d.params; save(); return render(); }
    if (b.id === 'to-avatar') { shelf = 'avatar'; return goShop(); }
    if (d.shelf) { shelf = d.shelf; if (view !== 'shop') return goShop(); render(); return refocus(`[data-shelf=${shelf}]`); }
    if (d.rack) { rack = d.rack; render(); return refocus(`[data-rack=${rack}]`); }
    if (d.buy) return trade(d.buy, false);
    if (d.use) return trade(d.use, true);
    if (d.choose) return start({ mode: d.choose, seed: `matrixle-${today()}` });
    if (d.joining !== undefined) { joining = !!d.joining; return render(); }
    if (b.id === 'to-account') { joining = !who; typedName = who ? who.name : typedName; view = 'account'; render(); return scrollTo(0, 0); }
    if (b.id === 'guest') { device.set('guest', true); return goHome(); }
    if (b.id === 'leave') { b.disabled = true; return leave(); }
    if (b.id === 'to-shop') return goShop();
    if (b.id === 'to-space' || b.id === 'to-rows') { game.cur.stage = b.id.slice(3); save(); return render(); }
    if (b.id === 'hint') return hint();
    if (b.id === 'undo') return stepBack();
    if (b.id === 'check') return check();
    if (b.id === 'none') return noInverse();
    if (b.id === 'next') return next();
    if (b.id === 'giveup') {
      if (d.sure) return finish('gaveUp');
      d.sure = '1'; b.textContent = 'בטוח? לחיצה נוספת תציג את הפתרון';
    }
  });

  // After a redraw, back to the button that was pressed, at the same place on the page.
  const refocus = selector => app.querySelector(selector).focus({ preventScroll: true });
  const goShop = () => { view = 'shop'; render(); scrollTo(0, 0); };
  $('logo').onclick = goHome;
  wallet.onclick = goShop;
  $('help-open').onclick = () => $('help').showModal();
  $('help-close').onclick = () => $('help').close();
  // A tab left open overnight shows the new day when it comes back, and what other devices saved.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (who && synced().dirty) sync(); return; }
    look = due = 0; active = Date.now(); notice(); // and ask the server at once
    if (view === 'duel' && !count && match && match.state === 'playing' && !match.mine) return openDuel();
    if (view === 'home') render();
  });
  for (const type of ['focus', 'pageshow', 'online']) addEventListener(type, () => { look = 0; active = Date.now(); });
  setInterval(tick, 250);
  setInterval(() => { beat(); watch(); }, 500);
  for (const type of ['pointerdown', 'pointermove', 'keydown']) document.addEventListener(type, () => { active = Date.now(); });
  $('notice').addEventListener('click', e => { const b = e.target.closest('button'); if (b) answer(b); });
  dress();
  // The first visit starts with the account screen, which can be skipped.
  if (A.available && !who && !device.get('guest') && !bank.played && !store.get('game')) view = 'account';
  store.set('stats', bank);
  meet();
  render();
  sync().then(() => { if (!trouble) grant(); });
}

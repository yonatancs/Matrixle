{
  const M = globalThis.MatrixMath, P = globalThis.MatrixPuzzles, W = globalThis.MatrixRewards, A = globalThis.MatrixAccount, C = globalThis.MatrixCloud, B = globalThis.MatrixBattles, I = globalThis.MatrixIcons, F = globalThis.MatrixFriends, V = globalThis.MatrixAvatar, E = globalThis.MatrixEvent;
  const $ = id => document.getElementById(id);
  const app = $('app'), clock = $('clock'), wallet = $('wallet');

  const NAMES = { reduce: 'דירוג מטריצה', homogeneous: 'מערכת הומוגנית', multiply: 'כפל מטריצות', invert: 'מטריצה הופכית', build: 'בניית מטריצה' };
  // How the player works: the site computes each row operation, the player computes it,
  // or everything is done on paper and only the result is typed.
  const MODES = { computer: 'מחשב', manual: 'ידני', paper: 'דף ועט' };
  const HOW = {
    computer: 'בוחרים פעולה והאתר מחשב.',
    manual: 'בוחרים פעולות לחץ, ומחשבים לבד את השורות שהשתנו. החלפת שורות נעשית לבד.',
    paper: 'פותרים בדף וכותבים כאן רק את התוצאה.',
  };
  const TASKS = {
    reduce: 'מצאו את מרחב הפתרונות של <bdi dir="ltr">(A|b)</bdi> בעזרת דירוג. לא חייבים להגיע לצורה הקנונית.',
    homogeneous: 'מצאו את מרחב הפתרונות של <bdi dir="ltr">Ax = 0</bdi> בעזרת דירוג. לא חייבים להגיע לצורה הקנונית.',
    multiply: 'מלאו את תוצאת המכפלה.',
    invert: 'מצאו את <bdi dir="ltr">A⁻¹</bdi> בעזרת דירוג של <bdi dir="ltr">(A|I)</bdi>, או קבעו שאין הופכית.',
  };

  const RAID_INVERT = 'מצאו את <bdi dir="ltr">A⁻¹</bdi> בעזרת דירוג של <bdi dir="ltr">(A|I)</bdi>. למטריצה הזאת יש הופכית.';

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
  //   daily round, chosen once. kind and level belong to training (practice). duel: the id of a battle,
  //   which is also practice as far as points and corrections go. given: the matrix that the other
  //   player built, in a battle of the kind 'build'. raid: {i, n, at} for matrix n of infinity stone i
  //   in the event (js/event.js), begun at that time of the server. It is practice with one answer.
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
    puzzles = g.raid ? P.raid(g.seed, g.raid.i) : g.given ? [P.custom(g.given)] : g.practice ? P.drill(g.seed, g.kind, g.level) : P.daily(g.day);
    resetUi();
  };
  const start = extra => {
    load({ v: 2, day: today(), practice: false, ...extra, splits: [], cur: fresh(extra.mode), phase: 'play' });
    view = 'play'; save(); touch(); render(); scrollTo(0, 0);
  };
  const startDrill = () => start({ practice: true, ...bank.drill, seed: `drill-${Math.random()}` });
  const save = () => { if (game.raid) { if (game.phase === 'play') store.set('raid', game); } else if (game.duel) store.set('duel', game); else if (!game.practice) { store.set('game', game); touch(4000); } };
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
    if (game.duel) {
      const { ms } = game.splits[0], earned = how ? 0 : W.drillPoints(Math.floor(ms / 1000), game.level);
      if (earned) setBank({ ...bank, points: bank.points + earned });
      report({ ms, end: how || 'solved', earned });
    }
    if (game.raid) game.raid.how = D.ended(game.raid, game.splits[0].ms, how);
    save(); if (!game.duel && !game.raid) touch();
    render();
    if (how === 'missed') scrollTo(0, 0);
  };
  const next = () => {
    if (game.duel) { game.phase = 'done'; save(); return openDuel(); }
    if (game.raid) return D.back(game.raid);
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
    look = Date.now() + (view === 'play' ? 30e3 : 15e3);
    running = running || exchange().then(() => '', e => e.code || 'server').then(code => {
      running = null;
      if (code === 'conflict') { look = Date.now() + 1000; return; } // another device saved just now
      if (!code && edits !== at) { clearTimeout(timer); timer = setTimeout(sync, 300); }
      if (!code && who) show();
      if (code) look = Date.now() + (code === 'busy' ? 120e3 : 20e3);
      if (trouble !== code) { trouble = code; if (view === 'home') redraw(); }
    });
    return running;
  };
  // While someone is here, what other devices saved shows up by itself.
  const watch = () => {
    if (!who || document.hidden || trouble === 'signin' || Date.now() - active > 10 * 60e3 || view === 'play' && game.raid) return;
    if (Date.now() > look) sync();
    if (Date.now() > champDue && view !== 'play') seekFirst();
  };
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
    if (!synced().dirty) for (const k of ['stats', 'game', 'sync', 'listed', 'card', 'pals', ...D.KEYS]) store.drop(k);
    clearTimeout(timer); invites = []; asks = []; champ = {}; notice(); who = null; trouble = ''; device.drop('account');
    bank = W.upgrade(store.get('stats'), today()); dress(); D.meet(); goHome();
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
  const fit = text => (text.length > 4 ? 'long' : text.length > 2 ? 'mid' : ''); // long numbers get smaller digits
  const cell = (x, cls = '') => { const t = M.fmt(x); return `<span class="${cls}" data-fit="${fit(t)}">${t}</span>`; };
  // One matrix. item(i, j) gives the HTML of an entry, and split draws the bar of an augmented
  // matrix before that column. One that is wider than the screen rolls sideways.
  const grid = (rows, cols, split, item) => {
    const bar = split > 0 && split < cols;
    const huge = cols > 6;
    return `${huge ? '<div class="roll">' : ''}<div class="mx${cols > 5 ? ' wide' : ''}${huge ? ' huge' : ''}" style="--n:${cols};grid-template-columns:${bar ? `repeat(${split},auto) 2px repeat(${cols - split},auto)` : `repeat(${cols},auto)`}">${
      Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => (bar && j === split ? '<i class="bar"></i>' : '') + item(i, j)).join('')).join('')}</div>${huge ? '</div>' : ''}`;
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
  const many = () => (puzzle().matrix.length > 4 ? ' many' : ''); // too many rows for one line on a phone
  const picker = (label, key, off) => `<div class="pick${many()}"><span>${label}</span><div role="group" aria-label="${label}">${pickers(key, off)}</div></div>`;
  const factor = '<input id="factor" inputmode="none" autocomplete="off" maxlength="9" placeholder="−2" aria-label="המקדם">';

  const panel = () => `<form class="panel" id="ops">
    <div class="tabs">${[['add', 'הוספת כפולה'], ['scale', 'כפל שורה'], ['swap', 'החלפת שורות']].map(([k, t]) =>
      `<button type="button" data-kind="${k}" aria-pressed="${ui.k === k}">${t}</button>`).join('')}</div>
    ${ui.k === 'add' ? picker('משנים את', 'i') + `<div class="pick${many()}"><span>מוסיפים לה</span><div role="group" aria-label="מוסיפים לה">${factor}<b>·</b>${pickers('j', ui.i)}</div></div>`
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
    return `<div class="flow">${matrix(p.matrix, undefined, width(p))}${arrow(`<em>בדף${isSystem(p) ? '<br>לא חובה לכתוב' : ''}</em>`)}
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
    return `<div class="space"><div class="mx vec">${rows.map(r => `<b>x${'₁₂₃₄₅₆₇₈₉'[r]}</b>`).join('')}</div><span>=</span>${list.map((part, i) =>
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
  const fill = cells => fields().forEach(e => { e.value = cells[e.id] || ''; e.dataset.fit = fit(e.value); });
  const paint = marks => fields().forEach(e => { e.className = marks[e.id] || ''; });
  // marks: colours of the typed cells by id, where the answer was typed. The daily round takes one
  // answer, so a wrong one ends the puzzle without points, and so do the infinity matrices. In training it can be corrected.
  const wrong = (text, marks) => {
    const { cur } = game;
    cur.errors++; cur.shown = true;
    if (!game.practice || game.raid) { cur.fault = text; cur.marks = marks; return finish('missed'); }
    save(); render(); paint(marks || {}); say(text);
    const first = fields().find(e => e.className && e.className !== 'ok');
    if (first) first.focus({ preventScroll: true });
  };
  const filled = (list = fields()) => {
    const bad = list.find(e => !M.parse(e.value));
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
    // Only not there yet, which costs nothing in the event.
    if (game.raid && !bad) return say('עוד לא הגעתם למטריצת היחידה בצד שמאל.');
    // In training the answer is not given away: there may be no inverse at all.
    wrong(bad ? `יש טעות חישוב בצעד ${bad.step}.` : p.answer || game.practice ? 'בצד שמאל צריכה להיות מטריצת היחידה.' : 'למטריצה הזאת אין הופכית.', {});
  };
  const whole = F => F.flat().every(Boolean); // every cell was typed
  // "No solution" and "only zero" leave nothing to write, so the matrix has to show them.
  const bare = p => game.cur.params === 'none' || (p.type === 'homogeneous' && !game.cur.params);
  const shows = p => {
    const n = p.unknowns, A = current(p);
    return game.cur.params === 'none' ? A.some(r => r[n].n && r.every((x, j) => j === n || !x.n))
      : new Set(A.map(r => r.findIndex(x => x.n)).filter(j => j >= 0)).size === n;
  };
  const SHOW = { none: 'כדי לקבוע שאין פתרון, דרגו עד שמופיעה שורה שכל המקדמים בה 0 והאיבר החופשי שונה מ־0.', 0: 'כדי לקבוע שיש רק פתרון אחד, דרגו עד שבכל עמודה יש איבר מוביל.' };
  // The solution space is the answer. The matrix is the way there, so it may be left before the
  // canonical form, or on paper not written at all.
  const checkSystem = p => {
    const { params, mode } = game.cur, paper = mode === 'paper';
    if (params === null) return say('בחרו קודם כמה פרמטרים יש בפתרון.');
    if (!filled(bare(p) ? undefined : fields().filter(e => e.id.startsWith('v-')))) return;
    if (bare(p) && !paper && !shows(p)) return say(SHOW[params]);
    const truth = M.solve(p.matrix, p.unknowns), count = params === (truth ? truth.basis.length : 'none');
    const marks = count && truth ? judge(p) : {}, right = count && Object.values(marks).every(Boolean);
    const F = paper && paperMatrix(p), final = paper && whole(F) && isFinal(p, F), bad = mistake(p);
    if (right && (!bare(p) || (paper ? final : !bad))) return finish();
    const text = [paper ? (final || !whole(F) ? '' : 'המטריצה הסופית לא נכונה.') : bad ? `יש טעות חישוב בצעד ${bad.step}.` : '',
      right ? 'מרחב הפתרונות נכון.' : count ? 'הווקטורים המסומנים לא נכונים.' : 'מספר הפרמטרים לא נכון.'].join(' ').trim();
    const { R } = M.rref(p.matrix, p.unknowns);
    wrong(text, Object.fromEntries(fields().map(({ id }) => {
      const [kind, a, b] = id.split('-');
      // Without a solution the constants have more than one right value, so they are not marked.
      const good = kind === 'v' ? !!marks[a] : !F[a][b] ? undefined : final || (truth || +b < p.unknowns ? M.eq(F[a][b], R[a][b]) : undefined);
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
    if (!part) return cur.mode !== 'paper' && bare(p) && !shows(p) ? SHOW[count] : 'מה שכתבתם נכון.';
    (part[0] === 'p' ? truth.point : truth.basis['ts'.indexOf(part[0])]).forEach((x, r) => { cur.cells[`v-${part[0]}-${r}`] = M.fmt(x); });
    return `מילאנו את ${PART[part[0]]}.`;
  };
  const hintText = p => {
    const { cur } = game, filledRow = i => `מילאנו את שורה ${i + 1}.`;
    if (!isRows(p)) { const i = fillRow('cell', p.answer, true); return i < 0 ? 'כל התאים נכונים.' : `מילאנו תא בשורה ${i + 1}.`; }
    if (cur.mode === 'paper') {
      if (p.type === 'invert' && !p.answer) return 'הדטרמיננטה היא 0.';
      const F = paperMatrix(p), done = isSystem(p) && (F.flat().some(Boolean) || cur.params === null || bare(p) ? whole(F) && isFinal(p, F) : true);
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
    if (!bank.hints || game.duel || game.raid) return;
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
    const mine = isRight(s) && (s.mode === 'paper' ? paperMatrix(p) : current(p)), own = !isRight(s) || !truth ? truth && { p: truth.point, t: truth.basis[0], s: truth.basis[1] } : typed(p);
    return `${matrix(mine && whole(mine) && isFinal(p, mine) ? mine : M.rref(p.matrix, p.unknowns).R, done, width(p))}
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
    app.innerHTML = `${head}</section><div class="solved lost" role="status"><strong>לא נכון</strong><p>${fault} ${game.raid ? 'בעוד 10 דקות תחכה לכם מטריצה חדשה לאבן הזאת.' : 'אין נקודות על החידה הזאת.'}</p>${onward}</div>
      ${marks ? `<h3>התשובה שלכם</h3><div class="board">${work(p, false)}</div>${isSystem(p) ? spacePanel(p) : ''}` : ''}
      <h3>הפתרון הנכון</h3><div class="board">${solvedBoard(p, s)}</div>${why(p) ? `<p class="solved">${why(p)}</p>` : ''}`;
    fill(game.cur.cells); fields().forEach(e => { e.readOnly = true; e.tabIndex = -1; });
    app.querySelectorAll('.free button').forEach(b => { b.disabled = true; });
    paint(marks || {});
  };

  const playView = () => {
    const p = puzzle(), head = `${steps()}<section class="task"><h2>${NAMES[p.type]}</h2>${game.duel ? `<p>קרב מול ${nicks(rest(match.s))}. ${about(match.s)}</p>` : ''}${game.raid ? `<p><b>${E.STONES[game.raid.i].name}</b></p>` : ''}`;
    if (game.phase === 'solved') {
      const s = game.splits[game.splits.length - 1], last = game.splits.length === puzzles.length;
      const onward = `<button type="button" class="main play" id="next">${game.raid ? (s.gaveUp || s.missed ? 'חזרה לאיוונט' : 'לפרס') : last ? 'לתוצאות' : 'לחידה הבאה'}</button>
        ${last ? '' : '<p class="note">השעון עצר. הוא ימשיך עם החידה הבאה.</p>'}`;
      if (s.missed) missedView(p, s, head, onward);
      else app.innerHTML = `${head}</section><div class="board">${solvedBoard(p, s)}</div>
        <div class="solved" role="status"><strong>${s.gaveUp ? 'זה הפתרון' : `נפתר תוך <bdi dir="ltr">${time(s.ms)}</bdi>`}</strong>${why(p) ? `<p>${why(p)}</p>` : ''}
        ${game.raid && !s.gaveUp ? `<p>${game.raid.how === 'stone' ? `${E.STONES[game.raid.i].name} שלכם.` : 'הזמן לאבן עבר, אבל תיבה מגיעה לכם.'}</p>` : ''}${onward}</div>`;
      return $('next').focus({ preventScroll: true });
    }
    const { cur } = game, { mode } = cur, system = isSystem(p), rows = isRows(p);
    const paper = rows && mode === 'paper', manual = rows && mode === 'manual';
    const reducing = rows && !paper && cur.stage === 'rows', space = system && (paper || !reducing);
    const filling = reducing && manual && cur.draft.length > 0 && !ui.adding; // typing the next matrix
    const button = (id, text, cls = 'line') => `<button type="button" class="${cls}" id="${id}">${text}</button>`;
    const acts = filling ? button('next-step', 'לצעד הבא', 'main') + (system ? button('to-space', 'למרחב הפתרונות') : '')
      : ui.adding ? ''
      : reducing && system ? button('to-space', 'למרחב הפתרונות', 'main')
      : button('check', 'סיימתי', 'main') + (rows && !system ? (game.raid ? '' : button('none', 'אין הופכית')) : space && !paper ? button('to-rows', 'חזרה לדירוג') : '');
    app.classList.toggle('broad', manual || paper);
    app.innerHTML = `${head}
        ${rows && game.practice && !game.duel ? `<div class="modes" role="group" aria-label="איך פותרים">${Object.entries(MODES).map(([k, t]) => `<button type="button" data-mode="${k}" aria-pressed="${mode === k}">${t}</button>`).join('')}</div>` : ''}
        <p>${game.raid && p.type === 'invert' ? RAID_INVERT : TASKS[p.type]}${rows ? ` ${HOW[mode]}` : ''}</p></section>
      <div class="board">${work(p, reducing)}</div>
      ${reducing && !filling ? panel() : ''}${space ? spacePanel(p) : ''}
      <p class="say" id="say" role="status"></p>
      <div class="acts">${acts}</div>
      ${(!game.practice || game.raid) && acts.includes('id="check"') ? '<p class="note once">יש תשובה אחת לכל חידה. אחרי ״סיימתי״ אי אפשר לתקן.</p>' : ''}
      ${game.raid ? '<p class="note once" id="late" role="status" hidden>הזמן לאבן עבר. אפשר להמשיך, ותשובה נכונה שווה עדיין תיבה.</p>' : ''}
      ${game.duel ? `<p class="note once" id="foe" role="status">${foeText()}</p>` : ''}
      <div class="foot">${bank.hints && !game.duel && !game.raid ? `<button type="button" class="quiet" id="hint">רמז (${bank.hints})</button>` : ''}<button type="button" class="quiet" id="giveup">ויתור והצגת הפתרון</button></div>`;
    if ($('formula')) preview();
    if ($('factor')) $('factor').value = ui.c;
    fill(cur.cells);
    if ($('factor') || fields().length) app.querySelector('.foot').insertAdjacentHTML('beforebegin', pad());
    const first = $('factor') || fields().find(e => !e.value);
    if (first) first.focus({ preventScroll: true });
  };

  const prize = r => [r.points ? `${num(r.points)} נק׳` : '', r.hints ? (r.hints === 1 ? 'רמז' : `${r.hints} רמזים`) : '',
    r.freezes ? (r.freezes === 1 ? 'הקפאת רצף' : `${r.freezes} הקפאות רצף`) : '',
    r.item ? `${W.item(r.item).kind === 'skin' ? 'עיצוב' : 'סימני'} ${W.item(r.item).name}` : ''].filter(Boolean).join(' + ');
  // The avatar shows the streak. It sleeps when there is none, and waits until today's round is done.
  const outfit = (streak = W.alive(bank, today())) => ({ ...bank, streak, first: champ.me });
  const mood = () => (!W.alive(bank, today()) ? 'asleep' : bank.last >= today() ? 'happy' : 'waiting');
  const avatar = (look = outfit(), how = mood()) => V.draw(look, { mood: how, label: `אווטאר${look.first ? ' של המקום הראשון' : ''}: ${how === 'asleep' ? 'ישן' : V.stage(look.streak).name}, רצף של ${look.streak}` });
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
    return `<div class="pet"><button type="button" id="to-avatar" aria-label="להלבשת האווטאר">${avatar()}</button><div>${champ.me ? '<strong>מקום ראשון בטופ 5</strong>' : ''}${text}<button type="button" class="quiet" data-shelf="avatar">להלביש ולצבוע</button></div></div>`;
  };
  const statsBox = () => (!bank.played ? '' : `<div class="stats">${[[bank.best === null ? '–' : time(bank.best), 'שיא'], [W.alive(bank, today()), 'רצף ימים'], [bank.longest, 'רצף שיא'], [bank.played, 'סיבובים']].map(([v, t]) =>
    `<div><b>${v}</b><span>${t}</span></div>`).join('')}</div>`);

  // The parts of the site, by the id of the button that opens each: its icon and its short name.
  const PARTS = { 'to-duel': ['battle', 'קרבות 1V1'], 'to-friends': ['friends', 'חברים'], 'to-top': ['top', 'טופ 5'], 'to-hard': ['train', 'אימון'], 'to-learn': ['learn', 'למידה'], 'to-shop': ['shop', 'חנות'] };
  const part = (id, text = PARTS[id][1], cls = '') => `<button type="button" class="part ${cls}" id="${id}">${I[PARTS[id][0]]}<span>${text}</span></button>`;

  const homeView = () => {
    const g = daily(), date = new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
    const running = g && g.phase !== 'done', fighting = match && live(match.s);
    app.innerHTML = `<h1 class="mx hero" aria-label="Matrixle">${[...'MATRIXLE'].map((c, i) => `<span class="${['b', '', 'g', '', '', 'y', '', 'g'][i]}" aria-hidden="true">${c}</span>`).join('')}</h1>
      <div><p class="day">סיבוב ${today()}, ${date}</p>
      ${bank.played ? '' : '<p class="what">ארבע חידות מטריצות על זמן: דירוג, מערכת הומוגנית, כפל והופכית. מחר יהיו חדשות.</p>'}</div>
      ${D.card()}
      ${petBox()}
      <button type="button" class="main play" id="play">${running ? 'המשך' : g ? 'לתוצאות של היום' : 'Play'}</button>
      ${running && g.phase === 'play' ? '<p class="note">התחלתם כבר היום, והשעון עדיין רץ.</p>' : ''}
      <nav class="parts" aria-label="עוד במשחק">
      ${A.available ? `<div class="arena">${part('to-duel', `<b>${fighting ? 'חזרה לקרב' : 'קרבות 1V1'}</b><small>${fighting ? (rest(match.s).length > 1 ? `קרב של ${rest(match.s).length + 1} שחקנים` : `מול ${nicks(rest(match.s))}`) : bank.wins ? `יש לכם ${winsText(bank.wins)}` : 'אותה מטריצה לכולם, והכי מהיר מנצח'}</small>`)}<div>${part('to-friends')}${part('to-top')}</div></div>` : ''}
      <div class="solo">${part('to-hard')}${part('to-learn')}${part('to-shop')}</div></nav>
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
  const levelName = id => W.level(id).name;
  const kindName = k => (k === 'all' ? 'כל הארבע' : NAMES[k]);
  const hardView = () => {
    const { kind, level } = bank.drill, best = id => W.drillPoints(0, id);
    const about = { easy: 'מטריצות קטנות: 2 משוואות, הופכית 2×2.', medium: 'כמו בסיבוב היומי: 3 משוואות, הופכית 3×3.', hard: '4 משוואות ב־4 נעלמים, מספרים גדולים, הופכית עם שברים.', extreme: '6 משוואות ב־6 נעלמים, הופכית 4×4. בערך 30 פעולות שורה, ובדרך יש שברים.' };
    app.innerHTML = `<section class="total">${I.train}<h2>תרגילי אימון</h2><p>מתאמנים כמה שרוצים, מחוץ לסיבוב היומי. הנקודות נמוכות יותר ולא תלויות ברצף.</p></section>
      <section><h3>איזה תרגיל?</h3><div class="choices">${[...P.TYPES, 'all'].map(k => `<button type="button" data-drill="${k}" aria-pressed="${kind === k}">${kindName(k)}</button>`).join('')}</div></section>
      <section><h3>איזו רמה?</h3><div class="choices levels">${W.LEVELS.map(x => `<button type="button" data-level="${x.id}" aria-pressed="${level === x.id}"><b>${x.name}</b><small>עד ${best(x.id)} נק׳</small></button>`).join('')}</div>
        <p class="note">${about[level]} על כל תרגיל שנפתר מקבלים ${num(W.level(level).limit)} פחות הזמן בשניות, חלקי ${W.level(level).divide}.</p></section>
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
  const RACKS = { color: 'צבע', hat: 'כובעים', face: 'פנים', clothes: 'בגדים', hold: 'ביד', battle: 'קרבות' };
  let shelf = 'avatar', rack = 'color';
  const shopView = () => {
    const price = x => {
      const owned = x.kind !== 'use' && W.owns(bank, x);
      if (owned) return `<button type="button" class="line" data-use="${x.id}"${bank[x.kind] === x.id ? ' disabled' : ''}>${bank[x.kind] === x.id ? 'בשימוש' : 'בחירה'}</button>`;
      if (x.days) return `<span class="note">פרס על ${x.days} ימים ברצף</span>`;
      if (x.wins) return `<span class="note">${winsText(x.wins)}</span>`;
      if (x.max && bank[x.id] >= x.max) return '<span class="note">יש לכם את המקסימום</span>';
      return `<button type="button" class="main" data-buy="${x.id}"${W.canBuy(bank, x) ? '' : ' disabled'} aria-label="קניית ${x.name} ב־${num(x.price)} נקודות">${num(x.price)} נק׳</button>`;
    };
    const kind = k => W.ITEMS.filter(x => (k === 'battle' ? x.wins : x.kind === k && !x.wins && (!(x.box || x.gift) || W.owns(bank, x)))), streak = W.alive(bank, today());
    const choice = (name, all, now) => Object.entries(all).map(([k, t]) => `<button type="button" data-${name}="${k}" aria-pressed="${k === now}">${t}</button>`).join('');
    const shelves = {
      avatar: () => `<div class="stand">${avatar()}</div><p class="note once">${streak ? `${V.stage(streak).name}, רצף של ${streak}. ` : ''}${V.STAGES.find(x => x.days > streak) ? `האווטאר גדל ברצף של ${V.STAGES.filter(x => x.days > Math.max(1, streak)).map(x => x.days).join(', ').replace(/, (\d+)$/, ' ו־$1')} ימים.` : 'הגעתם לשלב הכי גבוה.'}</p>
      <p class="say" id="say" role="status"></p>
      <div class="modes racks" role="group" aria-label="מה לובשים">${choice('rack', RACKS, rack)}</div>
      ${rack === 'battle' ? `<p class="note once">אלה לא עולים נקודות. הם נפתחים לפי ניצחונות בקרבות 1V1, ולכם יש ${bank.wins ? winsText(bank.wins) : 'בינתיים 0'}.</p>` : ''}
      <ul class="skins wear">${kind(rack).map(x => `<li>${V.draw({ ...bank, [x.kind]: x.id }, { plain: true, mood: 'happy' })}<b>${x.name}</b>${price(x)}</li>`).join('')}</ul>`,
      goods: () => `<p class="say" id="say" role="status"></p>
      <section><h3>עזרים</h3><ul class="goods">${kind('use').map(x => `<li><span><b>${x.name}</b><small>${x.text} יש לכם ${bank[x.id]}.</small></span>${price(x)}</li>`).join('')}</ul></section>
      <section><h3>עיצובים</h3><ul class="skins">${kind('skin').map(x => `<li><div class="swatch" data-skin="${x.id}" aria-hidden="true"><div class="mx"><span>1</span><span class="done">0</span><span class="to">−3</span><span>7</span></div></div><b>${x.name}</b>${price(x)}</li>`).join('')}</ul></section>
      <section><h3>סימנים לתוצאה שמשתפים</h3><ul class="goods">${kind('marks').map(x => `<li><span><b>${x.name}</b> ${x.marks.join('')}</span>${price(x)}</li>`).join('')}</ul></section>`,
      prizes: () => `<section><h3>פרסים על רצף ימים</h3><ol class="goods track">${W.REWARDS.map(r => `<li class="${streak >= r.days ? 'got' : ''}"><b class="days">${r.days}</b><span>${prize(r)}${grown(r.days) ? `<small>האווטאר: ${V.stage(r.days).name}</small>` : ''}</span><span class="note">${streak >= r.days ? 'הושג ברצף הזה' : daysText(r.days - streak)}</span></li>`).join('')}</ol>
      <p class="note">הרצף גדל בכל יום שבו מסיימים את הסיבוב היומי עם תשובה נכונה אחת לפחות.</p></section>
      <section><h3>פרסים על ניצחונות בקרבות</h3><ol class="goods track">${kind('battle').map(x => `<li class="${bank.wins >= x.wins ? 'got' : ''}"><b class="days">${x.wins}</b><span>${x.name}</span><span class="note">${bank.wins >= x.wins ? 'שלכם' : x.wins - bank.wins === 1 ? 'עוד ניצחון אחד' : `עוד ${x.wins - bank.wins} ניצחונות`}</span></li>`).join('')}</ol></section>`,
    };
    app.innerHTML = `<section class="total"><h2>חנות ופרסים</h2><b>${num(bank.points)}</b><p>נקודות. צוברים אותן באתגר היומי: השניות שנשארו × תשובות נכונות × ימי רצף. גם תרגילי אימון וקרבות מוסיפים קצת.</p></section>
      <div class="tabs" role="group" aria-label="מדפים">${choice('shelf', SHELVES, shelf)}</div>
      ${shelves[shelf]()}
      <button type="button" class="line" id="home">לעמוד הראשי</button>`;
    $('home').onclick = goHome;
  };
  const trade = (id, using) => {
    const x = W.item(id);
    if (using) { if (W.owns(bank, x)) setBank({ ...bank, [x.kind]: id }); }
    else { if (!W.canBuy(bank, x)) return; setBank(W.buy(bank, id)); }
    const y = scrollY;
    render(); scrollTo(0, y);
    say(using ? `${x.name}: בשימוש.` : `קניתם: ${x.name}.`, false);
  };

  const tick = () => {
    if (view === 'play') {
      // An infinity matrix counts down to the end of its time, and then on.
      const left = game.raid ? E.STONES[game.raid.i].minutes * 60e3 - total() : 0;
      clock.textContent = !game.raid ? time(total()) : left > 0 ? time(left + 999) : `+${time(-left)}`;
      clock.classList.toggle('late', !!game.raid && left <= 0);
      if ($('late')) $('late').hidden = left > 0;
    }
    D.tick();
    const until = $('until');
    if (until) {
      const now = new Date();
      if (today() !== game.day) { until.textContent = 'הסיבוב החדש כבר מחכה בעמוד הראשי.'; return; }
      const left = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now;
      until.innerHTML = `הסיבוב הבא בעוד <bdi dir="ltr">${time(left)}</bdi>`;
    }
  };
  const render = () => {
    // A matrix that was rolled sideways stays where it was.
    const roll = view === 'play' && app.querySelector('.roll'), left = roll ? roll.scrollLeft : 0;
    app.className = view;
    clock.hidden = view !== 'play'; wallet.hidden = view === 'play'; notice();
    ({ home: homeView, play: playView, results: resultsView, shop: shopView, hard: hardView, choose: chooseView, account: accountView, duel: duelView, friends: friendsView, friend: palView, top: topView, learn: learnView, doom: D.view })[view]();
    if (left && view === 'play' && app.querySelector('.roll')) app.querySelector('.roll').scrollLeft = left;
    tick();
  };
  // Draws the page again where it stands, without taking the player out of a field or dropping a message.
  const redraw = () => {
    const said = $('say') && $('say').cloneNode(true), y = scrollY, at = document.activeElement, { id, selectionStart: from, selectionEnd: to } = at || {}, inside = id && app.contains(at), open = !!app.querySelector('details[open]');
    render();
    if (said && said.textContent && $('say') && !$('say').textContent) say(said.textContent, said.classList.contains('err'));
    if (open && app.querySelector('details')) app.querySelector('details').open = true;
    if (inside && $(id)) { $(id).focus({ preventScroll: true }); if (from !== undefined && from !== null) $(id).setSelectionRange(from, to); }
    scrollTo(0, y);
  };

  /* ---------- Battles ---------- */
  // match: the battle on the screen, or null: {v: 2, id, s: its state (js/battles.js), mine: this
  //   player's own {ms, end, earned} once done, nth: which win it was, if it was one}.
  // Saved as 'fights': [{id, ms, end, sent}], battles this player finished and that are not counted yet.
  let match = null, invites = [], asks = [], due = 0, askDue = 0, tendDue = 0, asking = false, active = Date.now(), closed = false, count = 0;
  const myLook = () => V.pack(outfit());
  const setMatch = m => { match = m; if (m) store.set('match', m); else { store.drop('match'); store.drop('duel'); } };
  const fights = () => store.get('fights') || [];
  // At sign-in and when the page opens: find a battle in progress, and let others find this name.
  const meet = () => {
    match = who ? store.get('match') : null; if (match && match.v !== 2) setMatch(null);
    invites = []; asks = []; closed = false; shown = ''; best = null; champ = {}; champDue = 0; between = {}; party = []; due = askDue = tendDue = 0;
    pals = (who && store.get('pals')) || { list: [], cards: {} }; D.meet();
    if (who && store.get('listed') !== who.name) { const user = who; C.announce(user).then(() => { if (who === user) store.set('listed', user.name); }, () => { /* tried again next time */ }); }
  };
  const inDuel = () => view === 'duel' || (view === 'play' && !!game.duel);
  const live = s => !s.over && !s.off;
  const own = s => s.players.find(x => x.me), rest = s => s.players.filter(x => !x.me && x.state !== 'out');
  const secs = ms => `${time(ms)}.${Math.floor(ms / 100) % 10}`;
  const and = list => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} ו־${list[list.length - 1]}`);
  const nicks = list => and(list.map(x => nick(x.name)));
  const ending = r => (r.end === 'solved' ? secs(r.ms) : r.end === 'left' ? 'לא סיימו' : 'ויתור');
  const hour = ms => new Intl.DateTimeFormat('he-IL', { hour: '2-digit', minute: '2-digit' }).format(ms);
  const foeText = () => {
    if (!match) return '';
    const done = rest(match.s).filter(x => x.result), solved = done.filter(x => x.result.end === 'solved');
    return [solved.length ? `יש כבר פתרון מהצד של ${and(solved.map(x => `${nick(x.name)} (<bdi dir="ltr">${secs(x.result.ms)}</bdi>)`))}.` : '',
      ...[['gaveUp', 'ויתרו'], ['left', 'יצאו מהקרב']].map(([end, text]) => { const l = done.filter(x => x.result.end === end); return l.length ? `${text}: ${nicks(l)}.` : ''; }), match.s.until ? `הקרב נסגר ב־${hour(match.s.until)}.` : ''].filter(Boolean).join(' ');
  };

  // Brings what the server says into the battle, and moves the page along.
  const take = s => {
    if (!s) { setMatch(null); flash = 'הקרב נסגר.'; if (inDuel()) { view = 'duel'; render(); } return; }
    const was = match.s;
    if (s.at < was.at) return; // an older answer that came late
    setMatch({ ...match, s }); score(s);
    if (s.started && !was.started && !match.mine && inDuel() && !document.hidden) return countdown();
    if (JSON.stringify(s) === JSON.stringify(was)) return;
    if (view === 'duel' && !count) redraw();
    if ($('foe')) $('foe').innerHTML = foeText();
    notice();
  };
  const track = async () => { const { id } = match, s = await B.fetch(who, id); if (match && match.id === id) take(s); };
  // Counts a battle that is over, once.
  const score = s => {
    if (!s.over || !fights().some(x => x.id === s.id)) return;
    store.set('fights', fights().filter(x => x.id !== s.id));
    const won = s.winner === s.me;
    setBank({ ...bank, fights: bank.fights + 1, wins: bank.wins + won });
    between = {}; best = null;
    if (won && match && match.id === s.id) setMatch({ ...match, nth: bank.wins });
  };
  // Sends results that are not on the server yet, and looks at battles that ended without this player.
  const tend = async () => {
    const user = who;
    tendDue = Date.now() + 30e3;
    for (const x of fights()) {
      if (x.sent && match && match.id === x.id) continue; // track() asks about this one
      const s = await (x.sent ? B.fetch(user, x.id) : B.finish(user, x.id, x));
      if (who !== user) return;
      store.set('fights', s ? fights().map(y => (y.id === x.id ? { ...y, sent: true } : y)) : fights().filter(y => y.id !== x.id));
      if (s) { if (match && match.id === s.id) take(s); else score(s); }
    }
  };
  const report = mine => {
    setMatch({ ...match, mine });
    store.set('fights', [...fights(), { id: match.id, ms: mine.ms, end: mine.end, sent: false }]);
    tend().catch(() => { tendDue = 0; });
  };

  // Asks the server every so often, and only while someone is here: often in a battle, less for
  // invitations. Stays out of the daily round.
  const beat = () => {
    if (!who || closed || asking || count || Date.now() < due || Date.now() - active > 10 * 60e3 || view === 'play' && (!game.practice || game.raid)) return;
    const user = who, s = match && match.s, on = s && live(s), near = s && inDuel();
    const pause = document.hidden ? 30e3 : !near ? 15e3 : on ? 2500 : 5000;
    // Set before asking, so that whoever sets it to 0 meanwhile is heard.
    asking = true; due = Date.now() + pause;
    const friends = Date.now() > askDue;
    if (friends) askDue = Date.now() + 60e3;
    // Two players may invite each other, so invitations are also looked for while waiting for answers.
    Promise.all([on && track(), !(on && s.started) && B.incoming(user).then(list => { if (who === user) { invites = list; notice(); } }),
      friends && F.requests(user).then(list => { if (who === user) { asks = list; notice(); } }), (Date.now() > tendDue || fights().some(x => !x.sent)) && tend()])
      .catch(e => { closed = e.code === 'denied' || e.code === 'signin'; due = Date.now() + (e.code === 'busy' ? 120e3 : pause * 2); })
      .then(() => { asking = false; });
  };

  // The line above the page: a battle that waits for this player, an invitation, or a friend request.
  const about = s => (s.kind === 'multiply' ? levelName(s.level) : `${s.kind === 'build' ? `${s.level}×${s.level}` : levelName(s.level)}, ${MODES[s.mode]}`);
  // The same with the kind of battle, where it was chosen.
  const fullAbout = s => `${s.kind === 'multiply' || s.kind === 'build' ? `${NAMES[s.kind]}, ` : ''}${about(s)}`;
  const notice = () => {
    const el = $('notice'), s = match && match.s, playing = view === 'play' || count, call = invites[0], ask = asks[0];
    const button = (act, text, cls = 'main') => `<button type="button" class="${cls}" data-act="${act}">${text}</button>`;
    const html = playing && !document.hidden || view === 'play' && (!game.practice || game.raid) ? ''
      : s && live(s) && !match.mine && (!inDuel() || s.started) ? `<p>הקרב מול ${nicks(rest(s))} ${s.started ? 'התחיל' : 'מחכה לכם'}.</p>${button('back', 'לקרב')}`
      : call ? `<p>הזמנה לקרב מ־${nick(call.players[0].name)}: ${fullAbout(call)}${call.players.length > 2 ? `, ${call.players.length} שחקנים` : ''}</p>${button('join', 'להיכנס')}${button('refuse', 'לא עכשיו', 'line')}`
      : ask && view !== 'friends' ? `<p>בקשת חברות מ־${nick(ask.name)}</p>${button('befriend', 'לאשר')}${button('ignore', 'לא', 'line')}` : '';
    if (el.dataset.now !== html) { el.dataset.now = html; el.innerHTML = html; }
    el.hidden = !html;
    document.title = html ? '(1) Matrixle' : 'Matrixle';
  };
  const answer = async b => {
    const { act } = b.dataset, call = invites[0], ask = asks[0], user = who;
    if (act === 'back') return openDuel();
    b.disabled = true;
    try {
      if (act === 'befriend' || act === 'ignore') { await reply(ask.key, act === 'befriend'); return; }
      if (act === 'join' && match) await quit();
      const s = await B.answer(user, call.id, act === 'join', myLook());
      invites = invites.filter(x => x !== call);
      if (act === 'join' && who === user) {
        if (s && live(s) && own(s).state === 'on') begin(s); else { flash = 'ההזמנה כבר לא בתוקף.'; openDuel(); }
      }
    } catch { b.disabled = false; $('notice').querySelector('p').textContent = 'אין חיבור לשרת. נסו שוב.'; $('notice').dataset.now = ''; return; }
    notice();
  };

  // party: the friends chosen for the next battle. flash: a message to show once.
  let flash = '', typedFoe = '', party = [];
  const openDuel = () => {
    const saved = store.get('duel');
    if (match && match.seen && view !== 'duel') setMatch(null); // its end was already on the screen
    // A puzzle that was already started goes on, with its clock.
    if (match && match.s.started && !match.mine && saved && saved.duel === match.id && saved.phase !== 'done') { load(saved); view = 'play'; }
    else {
      if (match && match.s.over && !match.mine) { setMatch(null); flash = 'הקרב נסגר בלעדיכם.'; }
      view = 'duel';
    }
    due = 0; render(); scrollTo(0, 0);
    if (view === 'duel' && match && match.s.started && !match.mine) countdown();
    if (view === 'duel' && !match) loadPals();
  };
  const begin = s => { setMatch({ v: 2, id: s.id, s, mine: null }); view = 'duel'; due = 0; render(); scrollTo(0, 0); if (s.started) countdown(); };
  // Three seconds of warning, and then the same matrix for everyone.
  const countdown = () => {
    if (count) return;
    const { id, s } = match;
    count = 3; view = 'duel'; render(); scrollTo(0, 0);
    const down = setInterval(() => {
      if (!match || match.id !== id || view !== 'duel') { clearInterval(down); count = 0; return; }
      if (--count) return render();
      clearInterval(down);
      const { given } = s.kind === 'build' ? rest(s)[0] : {};
      store.drop('making');
      load({ v: 2, day: today(), practice: true, duel: id, kind: s.kind, level: given ? W.buildLevel(P.effort(given)) : s.level, given, seed: `battle-${id}`, splits: [], cur: fresh(s.kind === 'multiply' ? 'computer' : s.mode), phase: 'play' });
      view = 'play'; save(); render(); scrollTo(0, 0);
    }, 1000);
  };
  const failure = e => ({ self: 'אי אפשר להזמין את עצמכם.', closed: 'האיוונט כבר נסגר.', missing: `לא מצאנו שחקן בשם ״${e.name}״. אם יש שם כזה, צריך להיכנס איתו לאתר פעם אחת ואז לנסות שוב.`, denied: 'החלק הזה עוד לא הופעל באתר.' }[e.code] || PROBLEMS[e.code] || 'משהו השתבש. נסו שוב.');
  // Runs something that a button started. While it runs the button is off, and a problem is written on the page.
  const doing = async (b, work) => {
    b.disabled = true;
    try { await work(who); } catch (e) { if (b.isConnected) b.disabled = false; say(failure(e)); }
  };
  const invite = (b, rivals, set) => doing(b, async user => {
    const s = await B.create(user, await rivals(user), set, myLook());
    if (who !== user) return;
    if (match) await quit();
    typedFoe = ''; party = []; begin(s);
  });
  const sendInvite = () => {
    const typed = $('rival').value.split(',').map(A.clean).filter(Boolean), chosen = pals.list.filter(x => x.yes && party.includes(x.key));
    if (!typed.length && !chosen.length) return say(pals.list.some(x => x.yes) ? 'בחרו חברים או כתבו שם משתמש.' : PROBLEMS.name);
    if (bank.fight.kind === 'build' && typed.length + chosen.length > 1) return say('בקרב בניית מטריצה משחקים אחד מול אחד. בחרו שחקן אחד.');
    if (typed.length + chosen.length > B.MOST - 1) return say(`אפשר להזמין עד ${B.MOST - 1} שחקנים.`);
    say('רק רגע…', false);
    invite($('invite'), async user => [...chosen, ...await Promise.all(typed.map(n => C.lookup(user, n)))], { ...bank.fight, level: bank.fight.kind === 'build' ? bank.fight.size : bank.fight.level });
  };
  // Changes the battle on the screen and shows the result.
  const act = (b, work) => { const { id } = match; doing(b, async user => { const s = await work(user, id); if (match && match.id === id) { take(s); due = 0; if (view === 'duel' && !count) redraw(); } }); };
  // Leaving tells the others. After the end there is nothing to tell.
  const quit = async () => {
    const m = match, user = who;
    setMatch(null); count = 0;
    if (!m || m.mine || !live(m.s)) return;
    if (m.s.started) setBank({ ...bank, fights: bank.fights + 1 });
    try { await B.leave(user, m.id); } catch { /* the others see no answer */ }
  };

  const heading = (title, text = '', icon = '') => `<section class="total">${icon}<h2>${title}</h2>${text ? `<p>${text}</p>` : ''}</section>`;
  const needAccount = (title, text, icon) => { app.innerHTML = `${heading(title, text, icon)}<p class="note once">בשביל זה צריך חשבון.</p><button type="button" class="main play" id="to-account">הרשמה או כניסה</button>`; };
  const line = '<p class="say" id="say" role="status"></p>', dots = '<p class="wait" aria-hidden="true"><i></i><i></i><i></i></p>';
  // What the battle is about, and then its level or size, and the way of solving.
  const FIGHTS = { solve: ['דירוג', 'פותרים מערכת משוואות.'], multiply: ['כפל מטריצות', 'כופלים שתי מטריצות.'], build: ['בניית מטריצה', 'רק לשני שחקנים. כל אחד בונה מטריצה, והשני פותר אותה. מי שפותר מהר יותר מנצח.'] };
  const kindBox = now => `<div class="choices three" role="group" aria-label="סוג הקרב">${Object.entries(FIGHTS).map(([k, [t]]) => `<button type="button" data-fight="kind:${k}" aria-pressed="${now === k}">${t}</button>`).join('')}</div><p class="note">${FIGHTS[now][1]}</p>`;
  const fightBox = now => `${now.kind === 'build'
    ? `<div class="choices three levels" role="group" aria-label="גודל">${['3', '4', '5'].map(n => `<button type="button" data-fight="size:${n}" aria-pressed="${now.size === n}"><b><bdi dir="ltr">${n}×${n}</bdi></b><small>${n} משוואות</small></button>`).join('')}</div>`
    : `<div class="choices levels" role="group" aria-label="רמה">${W.LEVELS.map(x => `<button type="button" data-fight="level:${x.id}" aria-pressed="${now.level === x.id}"><b>${x.name}</b><small>עד ${num(W.drillPoints(0, x.id))} נק׳</small></button>`).join('')}</div>`}
    ${now.kind === 'multiply' ? '' : `<div class="modes" role="group" aria-label="איך פותרים">${Object.entries(MODES).map(([k, t]) => `<button type="button" data-fight="mode:${k}" aria-pressed="${now.mode === k}">${t}</button>`).join('')}</div><p class="note">${HOW[now.mode]}</p>`}`;
  /* The matrix that this player builds for the other one: {id: the battle, cells: the typed text by input id}. */
  const making = () => { const m = store.get('making'); return m && match && m.id === match.id ? m : { id: match.id, cells: {} }; };
  const built = n => { const { cells } = making(), M0 = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => M.parse(cells[`b-${i}-${j}`] || ''))); return M0.map(r => r.map(x => x && (x.d === 1 ? x.n : NaN))); };
  const FLAWS = { range: `בכל תא צריך להיות מספר שלם מ־${ltr(`−${P.REACH}`)} עד ${P.REACH}.`, free: 'יש כאן יותר מדי שורות תלויות: בתשובה יכולים להיות לכל היותר 2 פרמטרים.', long: 'בדרך לפתרון יוצאים מספרים ארוכים מדי. נסו להקטין כמה מספרים או להוסיף אפסים.' };
  // What the matrix in the cells is worth, while it is being built.
  const worth = n => {
    const A0 = built(n), left = A0.flat().filter(x => x === null).length;
    if (left) return `עוד ${left === 1 ? 'תא אחד' : `${left} תאים`}. כל תא: מספר שלם מ־${ltr(`−${P.REACH}`)} עד ${P.REACH}.`;
    const flaw = P.flaw(A0), truth = !flaw && M.solve(A0, n);
    return flaw ? FLAWS[flaw] : `${!truth ? 'למערכת הזאת אין פתרון' : truth.basis.length ? `בתשובה יש ${truth.basis.length === 1 ? 'פרמטר אחד' : '2 פרמטרים'}` : 'יש פתרון אחד'}, ובדרך הרגילה מגיעים אליו ב־${P.effort(A0)} פעולות שורה.`;
  };
  const makeView = (s, out) => {
    const n = +s.level, me = own(s), foe = rest(s)[0];
    if (me.given) { app.innerHTML = `${heading('המטריצה שלכם נשלחה', `מחכים למטריצה של ${nick(foe.name)}. ברגע שהיא מוכנה הקרב מתחיל.`)}<div class="board">${matrix(me.given, undefined, n)}</div>${dots}${line}${out()}`; return; }
    app.innerHTML = `${heading('בונים מטריצה', `${nick(foe.name)} צריכים לפתור את המטריצה שתבנו, ואתם את שלהם. ${foe.given ? 'המטריצה שלהם כבר מוכנה.' : 'גם הם בונים עכשיו.'}`)}
      <div class="board">${inputs('b', n, n + 1, n)}</div>
      <p class="note once" id="worth" role="status">${worth(n)}</p>${line}
      <button type="button" class="main play" id="give">המטריצה מוכנה</button>
      <div class="foot"><button type="button" class="quiet" id="invent">מילוי אקראי</button><button type="button" class="quiet" id="wipe">ניקוי</button></div>${pad()}${out()}`;
    const { cells } = making();
    fill(cells);
  };
  const lookOf = x => ({ ...V.unpack(x.look || (pals.cards[x.key] || {}).look), first: x.key === champ.key });
  // Everybody's avatars. mood(x) and under(x) are for one player.
  const crowd = (list, mood, under = () => '') => `<div class="crowd n${list.length}">${list.map((x, i) => `${i === 1 && list.length === 2 ? '<i>VS</i>' : ''}<div>${avatar(x.me ? outfit() : lookOf(x), mood(x))}${x.me ? '<b>אתם</b>' : nick(x.name)}${under(x)}</div>`).join('')}</div>`;

  const duelView = () => {
    const out = (text = 'יציאה מהקרב') => `<div class="foot"><button type="button" class="quiet" id="quit">${text}</button></div>`, s = match && match.s;
    if (!who) return needAccount('קרבות 1V1', 'אותה מטריצה לכולם, ומי שפותר הכי מהר מנצח.', I.battle);
    if (!match) {
      const list = pals.list.filter(x => x.yes);
      app.innerHTML = `${heading('קרבות 1V1', `אותה מטריצה לכולם, ומי שפותר הכי מהר מנצח. עד ${B.MOST} שחקנים.`, I.battle)}
        <form class="panel entry" id="inviting"><h3>את מי מזמינים?</h3>
        ${list.length ? `<div class="chips" role="group" aria-label="חברים">${list.map(x => `<button type="button" data-party="${x.key}" aria-pressed="${party.includes(x.key)}">${V.draw(lookOf(x), { plain: true, mood: 'happy' })}${nick(x.name)}</button>`).join('')}</div>` : ''}
        <label for="rival">${list.length ? 'או לפי שם משתמש' : 'שם משתמש'}</label><input id="rival" dir="auto" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="אפשר כמה, עם פסיק ביניהם">
        <h3>איזה קרב?</h3>${kindBox(bank.fight.kind || 'solve')}
        ${fightBox(bank.fight)}
        ${line}<button class="main" id="invite">שליחת הזמנה</button></form>
        <p class="note once">ההזמנה מופיעה אצל מי שהאתר פתוח אצלו.</p>
        <div class="ends">${part('to-friends', undefined, 'line')}${part('to-top', undefined, 'line')}</div>`;
      $('rival').value = typedFoe;
      if (closed) flash = failure({ code: 'denied' });
      if (flash) { say(flash); flash = ''; }
      return;
    }
    const others = rest(s), me = own(s), host = me && me.host;
    if (count) { app.innerHTML = `${crowd(s.players.filter(x => x.state === 'on'), () => 'happy')}<section class="total"><h2>${NAMES[s.kind]}</h2><p>${about(s)}</p><b role="status">${count}</b></section>`; return; }
    if (s.off) { app.innerHTML = heading('לא הפעם', `הקרב בוטל מהצד של ${nick(s.players[0].name)}.`) + out('לקרב חדש'); return; }
    if (match.mine) { app.innerHTML = fightEnd(s, out); if (s.over && !match.seen) setMatch({ ...match, seen: true }); return; }
    if (s.started) { app.innerHTML = heading('הקרב מתחיל', 'רק רגע…') + out(); return; }
    if (s.agreed) return makeView(s, out);
    const waiting = others.filter(x => x.state === 'wait'), here = others.filter(x => x.state === 'on');
    const status = x => `<small class="${x.ready ? 'yes' : ''}">${x.state === 'wait' ? 'עוד אין תשובה' : x.state === 'out' ? 'לא הפעם' : x.ready ? 'מוכנים ✓' : 'עוד לא מוכנים'}</small>`;
    const text = !others.length ? 'אף אחד לא נכנס הפעם.' : waiting.length ? `מחכים לתשובה מ־${nicks(waiting)}. ההזמנה מופיעה שם תוך כמה שניות, אם האתר פתוח.`
      : !me.ready ? (s.kind === 'build' ? 'כולם כאן. אחרי ״מוכנים״ כל אחד בונה מטריצה לשני.' : 'כולם כאן. הקרב מתחיל כשכולם לוחצים ״מוכנים״.') : `מחכים שילחצו ״מוכנים״: ${nicks(here.filter(x => !x.ready))}.`;
    app.innerHTML = `${heading(fullAbout(s), text)}
      ${crowd(s.players, x => (x.state !== 'on' ? 'asleep' : x.ready ? 'happy' : 'waiting'), status)}
      ${others.length ? `<button type="button" class="${me.ready ? 'line' : 'main'} play" id="ready">${me.ready ? 'רגע, עוד לא' : 'מוכנים'}</button>` : ''}${line}
      ${host ? `${waiting.map(x => `<button type="button" class="quiet" data-without="${x.key}">להתחיל בלי ${nick(x.name)}</button>`).join('')}
        ${others.length ? `<details class="panel"><summary>${s.kind === 'build' ? 'שינוי הגודל או הדרך' : s.kind === 'multiply' ? 'שינוי הרמה' : 'שינוי הרמה או הדרך'}</summary>${fightBox({ ...s, size: s.level })}<p class="note">אחרי שינוי, כולם לוחצים שוב ״מוכנים״.</p></details>` : ''}` : ''}
      ${out(others.length ? undefined : 'לקרב חדש')}`;
    if (flash) { say(flash); flash = ''; }
  };
  // After this player is done: who else is, and at the end, who won.
  const fightEnd = (s, out) => {
    const { mine, nth } = match, list = s.players.filter(x => x.state === 'on').map(x => (x.me ? { ...x, result: x.result || mine } : x));
    const me = list.find(x => x.me), wait = list.filter(x => !x.result), solved = mine.end === 'solved', won = s.winner === s.me;
    const title = !s.over ? (solved ? 'סיימתם!' : 'ויתרתם') : won ? 'ניצחתם!' : !list.some(x => x.place) ? 'אף אחד לא פתר' : me.place === 1 ? 'תיקו' : list.length === 2 ? 'הפסדתם הפעם' : me.place ? `מקום ${me.place} מתוך ${list.length}` : 'הפעם בלי פתרון';
    const gift = nth && W.ITEMS.find(x => x.wins === nth), soon = W.ITEMS.find(x => x.wins > bank.wins);
    const order = [...list].sort((a, b) => (a.place || 9) - (b.place || 9) || !!b.result - !!a.result);
    return `${s.over ? crowd(list, x => (x.place === 1 ? 'happy' : 'waiting')) : ''}${heading(title, s.over ? `${NAMES[s.kind]}, ${about(s)}` : `מחכים ל־${nicks(wait)}.`)}
      ${solved && me.result && me.result.end === 'left' ? '<p class="note once">הקרב כבר היה סגור כשהפתרון שלכם הגיע.</p>' : ''}
      ${mine.earned ? `<p class="earned">+${num(mine.earned)} נקודות</p>` : ''}
      ${gift ? `<section class="award"><div class="stand">${avatar({ ...outfit(), [gift.kind]: gift.id }, 'happy')}</div><p class="prize first">פרס על ${winsText(nth)}: ${gift.name}</p>${bank[gift.kind] === gift.id ? '' : `<button type="button" class="line" data-use="${gift.id}">ללבוש</button>`}</section>`
        : nth && soon ? `<p class="note once">${winsText(nth)}. עוד ${soon.wins - bank.wins} עד ${soon.name}.</p>` : ''}
      <ol class="splits">${order.map(x => `<li><i class="q${x.result ? (x.result.end === 'solved' ? 0 : 2) : ''}">${x.place || ''}</i><span>${x.me ? 'אתם' : nick(x.name)}</span><b dir="${x.result && x.result.end === 'solved' ? 'ltr' : 'rtl'}">${x.result ? ending(x.result) : 'עוד באמצע'}</b></li>`).join('')}</ol>
      ${line}${s.over ? '<button type="button" class="main" id="again">עוד קרב עם אותם שחקנים</button>' : `${dots}<p class="note once">${s.until ? `הקרב נסגר ב־${hour(s.until)}, גם אם לא כולם סיימו. ` : ''}אפשר לצאת, והתוצאה תיספר גם בלי לחכות כאן.</p>`}${out(s.over ? 'יציאה' : undefined)}`;
  };

  /* ---------- Friends and winners ---------- */
  // pals: {list, cards by key}, kept on the device to be shown at once. pal: the key of the friend
  // on the screen. between: battles with a friend by key, best: the table of winners. null: not here yet.
  let pals = { list: [], cards: {} }, pal = null, between = {}, best = null, typedPal = '', shown = '', lost = '';
  let champ = {}, champDue = 0; // the first in the table of winners, who alone wears the halo
  // Fetches something for a page and draws the page again when it comes.
  const bring = async (pages, work) => {
    const user = who;
    if (!user) return;
    try { await work(user, () => who === user); lost = ''; } catch (e) { lost = failure(e); }
    if (who === user && pages.includes(view) && !(view === 'duel' && match)) redraw();
  };
  const loadPals = () => bring(['friends', 'friend', 'duel'], async (user, still) => {
    const list = (await F.list(user)).sort((a, b) => a.name.localeCompare(b.name, 'he'));
    const cards = Object.fromEntries(await Promise.all(list.filter(x => x.yes).map(async x => [x.key, await F.card(user, x.key)])));
    if (!still()) return;
    pals = { list, cards }; store.set('pals', pals); asks = list.filter(x => !x.yes && !x.asked); notice();
  });
  const reply = async (key, yes) => {
    await (yes ? F.accept : F.remove)(who, key);
    asks = asks.filter(x => x.key !== key); pals.list = pals.list.filter(x => x.key !== key || yes); notice();
    await loadPals();
  };
  // This player's own card, sent after every save that changed something on it.
  const show = async () => {
    const user = who, card = { name: who.name, look: myLook(), points: bank.points, streak: W.alive(bank, today()), until: bank.last + bank.freezes + 1, longest: bank.longest, wins: bank.wins, fights: bank.fights }, text = JSON.stringify(card);
    if (closed || text === shown || text === store.get('card')) return;
    shown = text;
    try {
      const { wins, fights: all } = await F.publish(user, card);
      if (who !== user) return;
      if (wins === card.wins) store.set('card', text);
      champDue = 0;
      // Wins that this copy of the account never heard of.
      if (wins > bank.wins || all > bank.fights) setBank({ ...bank, wins: Math.max(wins, bank.wins), fights: Math.max(all, bank.fights) });
    } catch (e) { if (e.code !== 'denied') shown = ''; }
  };
  const holds = c => (c && today() <= c.until ? c.streak : 0); // the streak on a card, as it stands today
  const winsText = n => (n === 1 ? 'ניצחון אחד' : `${n} ניצחונות`);
  const pointsText = c => (c ? `${num(c.points)} נק׳, ${winsText(c.wins)}` : 'עוד לא נכנסו לגרסה החדשה');

  const friendsView = () => {
    if (!who) return needAccount('חברים', 'מזמינים חברים לקרב ורואים כמה נקודות יש להם.', I.friends);
    const list = pals.list.filter(x => x.yes).sort((a, b) => ((pals.cards[b.key] || {}).points || 0) - ((pals.cards[a.key] || {}).points || 0)), wants = pals.list.filter(x => !x.yes && !x.asked), sent = pals.list.filter(x => !x.yes && x.asked);
    app.innerHTML = `${heading('חברים', list.length ? '' : 'מוסיפים חברים לפי שם המשתמש שלהם, ואז רואים כמה נקודות יש להם ומזמינים אותם לקרב.', I.friends)}
      ${wants.map(x => `<section class="panel ask"><p>בקשת חברות מ־${nick(x.name)}</p><button type="button" class="main" data-yes="${x.key}">לאשר</button><button type="button" class="line" data-no="${x.key}">לא</button></section>`).join('')}
      ${list.length ? `<div class="people">${list.map(x => { const c = pals.cards[x.key]; return `<button type="button" data-pal="${x.key}">${avatar(lookOf(x), holds(c) ? 'happy' : 'asleep')}<span>${nick(x.name)}<small>${pointsText(c)}</small></span></button>`; }).join('')}</div>` : ''}
      <form class="panel entry" id="befriending"><label for="friend">הוספת חבר</label><input id="friend" dir="auto" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="${A.NAME_MAX}" placeholder="שם משתמש">
      ${line}<button class="main" id="befriend">שליחת בקשה</button></form>
      ${sent.length ? `<section><h3>מחכים לאישור</h3><ul class="goods">${sent.map(x => `<li><span>${nick(x.name)}</span><button type="button" class="quiet" data-no="${x.key}">ביטול</button></li>`).join('')}</ul></section>` : ''}
      <div class="ends">${part('to-duel', undefined, 'line')}${part('to-top', undefined, 'line')}</div>`;
    $('friend').value = typedPal;
    if (flash || lost) { say(flash || lost, !flash); flash = ''; }
  };
  const palView = () => {
    const x = pals.list.find(y => y.key === pal && y.yes), c = x && pals.cards[pal], games = between[pal];
    if (!x) { view = 'friends'; return render(); }
    const pair = s => [own(s), s.players.find(y => y.key === pal)], who1 = s => { const [a, b] = pair(s); return B.better(a.result, b.result); };
    const ahead = games ? games.filter(s => who1(s) > 0).length : 0, behind = games ? games.filter(s => who1(s) < 0).length : 0;
    const date = ms => new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit', hour: '2-digit', minute: '2-digit' }).format(ms);
    app.innerHTML = `<div class="stand">${avatar(lookOf(x), holds(c) ? 'happy' : 'asleep')}</div>${heading(nick(x.name))}
      ${c ? `<div class="stats">${[[num(c.points), 'נקודות'], [holds(c), 'רצף ימים'], [c.wins, 'ניצחונות'], [c.fights, 'קרבות']].map(([v, t]) => `<div><b>${v}</b><span>${t}</span></div>`).join('')}</div>` : `<p class="note once">${pointsText(c)}</p>`}
      <button type="button" class="main play" id="fight-pal">הזמנה לקרב</button>${line}
      <section><h3>הקרבות ביניכם</h3>${!games ? (lost ? `<p class="note">${lost}</p>` : dots) : !games.length ? '<p class="note">עוד לא שיחקתם זה מול זה.</p>' : `
        <p class="duo"><span><b>${ahead}</b>אתם</span><i>:</i><span><b>${behind}</b>${nick(x.name)}</span></p>
        <ol class="splits games">${games.map(s => { const [a, b] = pair(s), w = who1(s), more = s.players.filter(y => y.state === 'on').length - 2;
          return `<li><i class="q${w > 0 ? 0 : w < 0 ? 2 : 1}"></i><span>${w > 0 ? 'ניצחתם' : w < 0 ? 'הפסדתם' : 'תיקו'}<small>${date(s.born)}<br>${NAMES[s.kind]}, ${about(s)}${more ? `, עם עוד ${more}` : ''}</small></span><span class="two"><small>אתם</small><b>${ending(a.result)}</b><small>${nick(x.name)}</small><b>${ending(b.result)}</b></span></li>`; }).join('')}</ol>`}</section>
      <div class="foot"><button type="button" class="quiet" id="to-friends">כל החברים</button><button type="button" class="quiet" id="unfriend">הסרה מהחברים</button></div>`;
  };
  const openPal = key => {
    pal = key; view = 'friend'; render(); scrollTo(0, 0);
    bring(['friend'], async (user, still) => { const [c, list] = await Promise.all([F.card(user, key), B.history(user, key)]); if (still()) { pals.cards[key] = c; between[key] = list; } });
  };
  const topView = () => {
    if (!who) return needAccount('טופ 5', 'חמשת השחקנים עם הכי הרבה ניצחונות בקרבות.', I.top);
    app.innerHTML = `${heading('טופ 5', 'הכי הרבה ניצחונות בקרבות. למקום הראשון יש הילת אלוף, וכשעוקפים אותו היא עוברת הלאה.', I.top)}
      ${!best ? (lost ? `<p class="note once">${lost}</p>` : dots) : !best.length ? '<p class="note once">עוד אין ניצחונות. הראשון יכול להיות שלכם.</p>' : `<ol class="people top">${best.map((x, i) => `<li class="${x.me ? 'me' : ''}"><i>${i + 1}</i>${V.draw({ ...V.unpack(x.look), first: !i }, { plain: true, mood: 'happy' })}<span>${nick(x.name)}<small>${winsText(x.wins)}</small></span></li>`).join('')}</ol>`}
      <p class="note once">${bank.wins ? `לכם יש ${winsText(bank.wins)}.` : 'לכם עוד אין ניצחונות.'}</p>
      <div class="ends"><button type="button" class="main" id="to-duel">לקרב</button><button type="button" class="line" data-rack="battle">פרסים על ניצחונות</button></div>`;
  };
  const openTop = () => { view = 'top'; lost = ''; render(); scrollTo(0, 0); bring(['top'], async (user, still) => { const list = await F.top(user); if (still()) crown(list); }); };
  // Who is first may change at any time, so it is asked again every few minutes and after battles.
  const crown = list => { best = list; champ = list[0] || {}; };
  const seekFirst = () => {
    champDue = Date.now() + 5 * 60e3;
    const user = who, was = champ.key;
    F.top(user).then(list => { if (who !== user) return; crown(list); if (champ.key !== was && ['home', 'shop', 'friends', 'friend', 'duel'].includes(view) && !count) redraw(); }, () => { /* without the halo until the next time */ });
  };
  const openFriends = () => { view = 'friends'; lost = ''; render(); scrollTo(0, 0); loadPals(); };
  const befriend = () => {
    const name = $('friend').value;
    if (!A.clean(name)) return say(PROBLEMS.name);
    doing($('befriend'), async user => { const x = await F.ask(user, name); if (who !== user) return; typedPal = ''; flash = x.yes ? `${x.name} ברשימת החברים.` : `הבקשה נשלחה ל־${x.name}.`; await loadPals(); });
  };

  /* ---------- Lessons ---------- */
  const lessons = globalThis.MatrixLearn({ matrix, formula });
  let reading = null; // the open lesson, or null for the list
  const learnView = () => {
    if (reading === null) {
      app.innerHTML = `<section class="total">${I.learn}<h2>למידה</h2><p>מה זו מטריצה, איך פותרים, למה זה עובד וכמה פתרונות יש. בכל שיעור יש ציור שאפשר להפעיל ושאלה לסיום.</p></section><div class="ways">${lessons.menu()}</div>`;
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

  /* ---------- Doom's Matrixes ---------- */
  const D = globalThis.MatrixDoom({ $, app, num, nick, time, store, device, say, dots, today, fresh, doing, redraw, MODES, HOW,
    who: () => who, view: () => view, bank: () => bank, setBank, look: myLook,
    idle: () => Date.now() - active > 10 * 60e3,
    // Whether a story may come up now by itself.
    free: () => view !== 'play' && !count && !(view === 'duel' && match),
    go: to => { view = to; render(); scrollTo(0, 0); },
    play: g => { load(g); view = 'play'; save(); render(); scrollTo(0, 0); } });

  /* ---------- Events ---------- */
  let field = null; // the input the on-screen keypad types into
  app.addEventListener('focusin', e => { if (e.target.matches('.mx input, #factor')) { field = e.target; field.select(); } });
  app.addEventListener('input', e => {
    if (e.target.id === 'factor') { ui.c = e.target.value; preview(); return; }
    if (e.target.id === 'username') { typedName = e.target.value; return; }
    if (e.target.id === 'rival') { typedFoe = e.target.value; return; }
    if (e.target.id === 'friend') { typedPal = e.target.value; return; }
    if (e.target.dataset.slide) { app.querySelector('.live').innerHTML = lessons.slide(e.target.dataset.slide, e.target.value); return; }
    if (!e.target.matches('.mx input')) return;
    e.target.className = ''; e.target.dataset.fit = fit(e.target.value);
    if (view === 'duel') { const m = making(); m.cells[e.target.id] = e.target.value; store.set('making', m); $('worth').textContent = worth(+match.s.level); return; }
    game.cur.cells[e.target.id] = e.target.value; save();
  });
  app.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'account') submitAccount(); else if (e.target.id === 'inviting') sendInvite(); else if (e.target.id === 'befriending') befriend(); else apply(); });

  // Enter never checks an answer: after the last empty field it only moves to the finish button.
  const advance = () => {
    if (field.id === 'factor') return apply();
    const list = fields(), i = list.indexOf(field), empty = [...list.slice(i + 1), ...list.slice(0, i)].find(e => !e.value);
    (empty || $('check') || $('next-step') || $('give')).focus();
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
    if (d.doom) return D.press(b);
    if (d.learn) return learnPress(d.learn);
    if (d.lesson) return openLesson(+d.lesson);
    if (d.fight) {
      const [k, v] = d.fight.split(':');
      if (match) return act(b, (user, id) => B.settle(user, id, { mode: match.s.mode, level: match.s.level, [k === 'size' ? 'level' : k]: v }));
      setBank({ ...bank, fight: { ...bank.fight, [k]: v } }); redraw();
      return refocus(`[data-fight="${d.fight}"]`);
    }
    if (d.party) { party = party.includes(d.party) ? party.filter(x => x !== d.party) : [...party, d.party]; redraw(); return refocus(`[data-party="${d.party}"]`); }
    if (d.without) return act(b, (user, id) => B.without(user, id, d.without));
    if (b.id === 'ready') {
      const { set } = match.s, yes = !own(match.s).ready;
      return act(b, async (user, id) => { const s = await B.ready(user, id, yes ? set : '', myLook()); if (yes && s && s.set !== set) flash = 'הרמה או הדרך השתנו בדיוק עכשיו. אם זה מתאים, לוחצים שוב ״מוכנים״.'; return s; });
    }
    if (b.id === 'give') {
      const A0 = built(+match.s.level), flaw = !A0.flat().includes(null) && P.flaw(A0);
      if (A0.flat().includes(null)) return filled();
      return flaw ? say(FLAWS[flaw]) : act(b, (user, id) => B.give(user, id, A0));
    }
    if (b.id === 'invent' || b.id === 'wipe') {
      const cells = {};
      if (b.id === 'invent') P.invent(+match.s.level).forEach((r, i) => r.forEach((x, j) => { cells[`b-${i}-${j}`] = M.fmt(M.F(x)); }));
      store.set('making', { id: match.id, cells }); redraw(); return refocus(`#${b.id}`);
    }
    if (b.id === 'again') { const { s } = match; return invite(b, async () => rest(s), s); }
    if (b.id === 'to-friends') return openFriends();
    if (b.id === 'to-top') return openTop();
    if (d.pal) return openPal(d.pal);
    if (d.yes || d.no) return doing(b, () => reply(d.yes || d.no, !!d.yes));
    if (b.id === 'fight-pal') { if (!match || match.mine) { if (match) setMatch(null); party = [pal]; } return openDuel(); }
    if (b.id === 'unfriend') {
      if (d.sure) return doing(b, async () => { await reply(pal, false); view = 'friends'; render(); });
      d.sure = '1'; b.textContent = 'בטוח? לחיצה נוספת תסיר'; return;
    }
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
    if (d.rack) { rack = d.rack; if (view !== 'shop') { shelf = 'avatar'; return goShop(); } render(); return refocus(`[data-rack=${rack}]`); }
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
      d.sure = '1'; b.textContent = game.raid ? 'בטוח? אחרי ויתור מחכים 10 דקות' : 'בטוח? לחיצה נוספת תציג את הפתרון';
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
    if (view === 'duel' && !count && match && match.s.started && !match.mine) return openDuel();
    if (view === 'home') render();
  });
  for (const type of ['focus', 'pageshow', 'online']) addEventListener(type, () => { look = 0; active = Date.now(); });
  setInterval(tick, 250);
  setInterval(() => { beat(); watch(); D.beat(); }, 500);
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

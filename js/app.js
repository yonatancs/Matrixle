{
  const M = globalThis.MatrixMath, P = globalThis.MatrixPuzzles;
  const $ = id => document.getElementById(id);
  const app = $('app'), clock = $('clock');

  const NAMES = { reduce: 'דירוג מטריצה', homogeneous: 'מערכת הומוגנית', multiply: 'כפל מטריצות', invert: 'מטריצה הופכית' };
  const TASKS = {
    reduce: 'הביאו את המטריצה לצורה המדורגת הקנונית בעזרת פעולות שורה.',
    homogeneous: 'דרגו את המערכת <bdi dir="ltr">Ax = 0</bdi> לצורה קנונית, ואז ענו כמה משתנים חופשיים יש בה.',
    multiply: 'מלאו את תוצאת המכפלה.',
    invert: 'מלאו את המטריצה ההופכית, או קבעו שאין כזאת. אפשר לכתוב שברים.',
  };
  const SQUARES = ['🟩', '🟨', '🟥'];

  // Browser storage may be blocked; the game then runs without memory.
  const store = {
    get: k => { try { return JSON.parse(localStorage.getItem('matrixle.' + k)); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem('matrixle.' + k, JSON.stringify(v)); } catch { /* not saved */ } },
  };

  const today = () => P.dayNumber(new Date());
  const time = ms => {
    const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), two = n => String(n).padStart(2, '0');
    return h ? `${h}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
  };

  /* ---------- State ---------- */
  // game: {day, practice, seed, splits: [{ms, errors, gaveUp, ops}], cur, phase: 'play' | 'solved' | 'done'}
  let view = 'home', game = null, puzzles = [];
  let ui = {}; // what is chosen in the row-operation panel, not saved

  const fresh = () => ({ start: Date.now(), errors: 0, ops: [], cells: [], reduced: false });
  const load = g => { game = g; puzzles = P.round(g.seed); ui = { k: 'add', i: 1, j: 0, c: '' }; };
  const start = practice => {
    const day = today();
    load({ day, practice, seed: practice ? `practice-${Math.random()}` : `matrixle-${day}`, splits: [], cur: fresh(), phase: 'play' });
    view = 'play'; save(); render();
  };
  const save = () => { if (!game.practice) store.set('game', game); };
  const daily = () => { const g = store.get('game'); return g && g.day === today() ? g : null; };

  const index = () => game.splits.length - (game.phase === 'play' ? 0 : 1);
  const puzzle = () => puzzles[index()];
  const quality = s => (s.gaveUp ? 2 : s.errors ? 1 : 0);
  const total = () => game.splits.reduce((s, x) => s + x.ms, 0) + (game.phase === 'play' ? Date.now() - game.cur.start : 0);

  const stats = () => ({ last: 0, played: 0, streak: 0, longest: 0, best: null, ...store.get('stats') });
  const record = () => {
    const s = stats();
    if (game.practice || s.last === game.day) return;
    const full = game.splits.every(x => !x.gaveUp);
    s.streak = full ? (s.last === game.day - 1 ? s.streak + 1 : 1) : 0;
    s.longest = Math.max(s.longest, s.streak);
    if (full) s.best = s.best === null ? total() : Math.min(s.best, total());
    s.played++; s.last = game.day;
    store.set('stats', s);
  };

  const finish = gaveUp => {
    const { start: from, errors, ops } = game.cur;
    game.splits.push({ ms: Date.now() - from, errors, gaveUp, ops: ops.length });
    game.phase = 'solved';
    save(); render();
  };
  const next = () => {
    if (game.splits.length === puzzles.length) {
      game.phase = 'done'; view = 'results'; record();
    } else {
      game.phase = 'play'; game.cur = fresh(); ui = { k: 'add', i: 1, j: 0, c: '' };
    }
    save(); render(); scrollTo(0, 0);
  };

  /* ---------- Pieces ---------- */
  const cell = (x, cls = '') => { const t = M.fmt(x); return `<span class="${cls}${t.length > 4 ? ' long' : ''}">${t}</span>`; };
  const matrix = (A, cls = () => '', extra) => {
    const cols = A[0].length + (extra ? 1 : 0);
    return `<div class="mx" style="grid-template-columns:repeat(${cols},auto)">${M.toF(A).map((r, i) =>
      r.map((x, j) => cell(x, cls(i, j))).join('') + (extra ? '<span class="zero">0</span>' : '')).join('')}</div>`;
  };
  const inputs = (rows, cols) => `<div class="mx" style="grid-template-columns:repeat(${cols},auto)">${Array.from({ length: rows * cols }, (_, t) =>
    `<input id="cell-${t}" inputmode="none" autocomplete="off" maxlength="9" aria-label="שורה ${Math.floor(t / cols) + 1} עמודה ${t % cols + 1}">`).join('')}</div>`;
  const pad = () => `<div class="pad" aria-label="מקלדת מספרים">${['1', '2', '3', '4', '5', '−', '⌫', '6', '7', '8', '9', '0', '/', '⏎'].map(k =>
    `<button type="button" data-key="${k}"${{ '−': ' aria-label="החלפת סימן"', '⌫': ' aria-label="מחיקה"', '⏎': ' aria-label="המשך"', '/': ' aria-label="קו שבר"' }[k] || ''}>${k}</button>`).join('')}</div>`;
  const say = (text, err = true) => { const el = $('say'); if (el) { el.textContent = text; el.className = 'say' + (err ? ' err' : ''); } };

  const isRows = p => p.type === 'reduce' || p.type === 'homogeneous';
  const toOp = o => ({ ...o, c: o.c && M.parse(o.c) });
  const current = p => game.cur.ops.map(toOp).reduce(M.rowOp, M.toF(p.matrix));

  /* ---------- Row operations ---------- */
  const formula = ({ k, i, j, c }) => {
    const R = n => 'R' + (n + 1), f = c && M.parse(c);
    if (k === 'swap') return `${R(i)} ↔ ${R(j)}`;
    if (!f || !f.n) return '';
    const size = M.fmt(M.F(Math.abs(f.n), f.d)), s = size === '1' ? '' : f.d > 1 ? `(${size})` : size;
    return k === 'scale' ? `${R(i)} → ${f.n < 0 ? '−' : ''}${s}${R(i)}` : `${R(i)} → ${R(i)} ${f.n < 0 ? '−' : '+'} ${s}${R(j)}`;
  };
  const picker = (label, key, off) => `<div class="pick"><span>${label}</span><div role="group" aria-label="${label}">${puzzle().matrix.map((_, r) =>
    `<button type="button" data-pick="${key}" data-row="${r}" aria-pressed="${ui[key] === r}"${off === r ? ' disabled' : ''}>R${r + 1}</button>`).join('')}</div></div>`;
  const factor = label => `<div class="pick"><label for="factor">${label}</label><div><input id="factor" inputmode="none" autocomplete="off" maxlength="9" placeholder="−2 , 1/3"></div></div>`;

  const panel = () => `<form class="panel" id="ops">
    <div class="tabs">${[['add', 'הוספת כפולה'], ['scale', 'כפל שורה'], ['swap', 'החלפת שורות']].map(([k, t]) =>
      `<button type="button" data-kind="${k}" aria-pressed="${ui.k === k}">${t}</button>`).join('')}</div>
    ${ui.k === 'add' ? picker('השורה שתשתנה', 'i') + picker('מוסיפים לה את', 'j', ui.i) + factor('כפול')
      : ui.k === 'scale' ? picker('השורה שתשתנה', 'i') + factor('כופלים ב־')
      : picker('שורה אחת', 'i') + picker('שורה שנייה', 'j', ui.i)}
    <div class="acts"><button class="main" id="apply">ביצוע <bdi dir="ltr" id="formula"></bdi></button>
      <button type="button" class="line" id="undo"${game.cur.ops.length ? '' : ' disabled'}>ביטול פעולה</button></div>
  </form>`;
  const preview = () => { const f = formula(ui); $('formula').textContent = f; $('apply').disabled = !f; };

  const rowsBoard = p => {
    const mark = (i, j) => (game.cur.reduced ? 'done' : (i === ui.i ? 'to' : ui.k !== 'scale' && i === ui.j ? 'from' : ''));
    return `<div class="rows"><div class="names">${p.matrix.map((_, r) => `<button type="button" data-pick="i" data-row="${r}" aria-label="בחירת שורה ${r + 1}">R${r + 1}</button>`).join('')}</div>
      ${matrix(current(p), mark, p.type === 'homogeneous')}</div>`;
  };

  const apply = () => {
    const op = { k: ui.k, i: ui.i };
    if (ui.k !== 'scale') op.j = ui.j;
    if (ui.k !== 'swap') op.c = ui.c;
    if (!formula(op)) return;
    const A = M.rowOp(current(puzzle()), toOp(op));
    if (A.flat().some(x => Math.abs(x.n) > 9999 || x.d > 9999)) return say('המספרים גדולים מדי. נסו פעולה אחרת.');
    game.cur.ops.push(op); ui.c = '';
    if (M.isRref(A)) {
      if (puzzle().type === 'reduce') return finish(false);
      game.cur.reduced = true;
    }
    save(); render();
  };

  /* ---------- Typed answers ---------- */
  const answerBoard = p => (p.type === 'multiply'
    ? `${matrix(p.a)}<span>·</span>${matrix(p.b)}<div class="new"><span>=</span>${inputs(p.answer.length, p.answer[0].length)}</div>`
    : `<span>A =</span>${matrix(p.matrix)}<div class="new"><span>A⁻¹ =</span>${inputs(p.matrix.length, p.matrix.length)}</div>`);

  const fields = () => [...app.querySelectorAll('.mx input')];
  const check = () => {
    const list = fields(), values = list.map(e => M.parse(e.value)), missing = values.findIndex(v => !v);
    if (missing >= 0) {
      list[missing].focus();
      return say(list[missing].value ? 'יש תא שאינו מספר.' : 'יש עוד תאים ריקים.');
    }
    const want = puzzle().answer && puzzle().answer.flat();
    if (want && values.every((v, i) => M.eq(v, want[i]))) return finish(false);
    game.cur.errors++; save();
    list.forEach((e, i) => { e.className = !want ? 'bad' : M.eq(values[i], want[i]) ? 'ok' : M.eq(values[i], M.neg(want[i])) ? 'sign' : 'bad'; });
    say('עוד לא. תקנו את התאים המסומנים.');
    (list.find(e => e.className !== 'ok') || list[0]).focus();
  };
  const noInverse = () => {
    if (!puzzle().answer) return finish(false);
    game.cur.errors++; save();
    say('למטריצה הזאת יש הופכית.');
  };

  /* ---------- Views ---------- */
  const steps = () => `<ol class="steps">${puzzles.map((p, i) => {
    const s = game.splits[i], now = i === index();
    return `<li class="${s ? 'q' + quality(s) : now ? 'now' : ''}"${now ? ' aria-current="step"' : ''}>${NAMES[p.type]}</li>`;
  }).join('')}</ol>`;

  const solvedBoard = p => {
    const done = () => 'done';
    if (isRows(p)) return matrix(M.rref(p.matrix).R, done, p.type === 'homogeneous');
    if (p.type === 'multiply') return `${matrix(p.a)}<span>·</span>${matrix(p.b)}<div class="new"><span>=</span>${matrix(p.answer, done)}</div>`;
    return `<span>A =</span>${matrix(p.matrix)}` + (p.answer ? `<div class="new"><span>A⁻¹ =</span>${matrix(p.answer, done)}</div>` : '');
  };
  const why = p => {
    if (p.type === 'homogeneous') return p.free ? `משתנים חופשיים: ${p.free}` : 'אין משתנים חופשיים, ולכן יש רק הפתרון הטריוויאלי.';
    if (p.type === 'invert' && !p.answer) return 'הדטרמיננטה היא 0, ולכן אין הופכית.';
    return '';
  };

  const playView = () => {
    const p = puzzle(), head = `${steps()}<section class="task"><h2>${NAMES[p.type]}</h2>`;
    if (game.phase === 'solved') {
      const s = game.splits[game.splits.length - 1], last = game.splits.length === puzzles.length;
      app.innerHTML = `${head}</section><div class="board">${solvedBoard(p)}</div>
        <div class="solved" role="status"><strong>${s.gaveUp ? 'זה הפתרון' : `נפתר תוך <bdi dir="ltr">${time(s.ms)}</bdi>`}</strong>${why(p) ? `<p>${why(p)}</p>` : ''}
        <button type="button" class="main play" id="next">${last ? 'לתוצאות' : 'לחידה הבאה'}</button>
        ${last ? '' : '<p class="note">השעון עצר. הוא ימשיך עם החידה הבאה.</p>'}</div>`;
      return $('next').focus({ preventScroll: true });
    }
    const rows = isRows(p), asking = game.cur.reduced;
    app.innerHTML = `${head}<p>${TASKS[p.type]}</p></section>
      <div class="board">${rows ? rowsBoard(p) : answerBoard(p)}</div>
      <p class="say" id="say" role="status"></p>
      ${asking ? `<section class="panel"><p><b>כמה משתנים חופשיים יש במערכת?</b></p><div class="free">${[0, 1, 2, 3].map(n => `<button type="button" data-free="${n}">${n}</button>`).join('')}</div></section>`
        : rows ? panel()
        : `<div class="acts"><button type="button" class="main" id="check">בדיקה</button>${p.type === 'invert' ? '<button type="button" class="line" id="none">אין הופכית</button>' : ''}</div>`}
      ${asking || ui.k === 'swap' && rows ? '' : pad()}
      <div class="foot"><button type="button" class="quiet" id="giveup">ויתור והצגת הפתרון</button></div>`;
    if (rows && !asking) {
      if ($('factor')) { $('factor').value = ui.c; $('factor').focus({ preventScroll: true }); }
      preview();
    }
    if (!rows) {
      fields().forEach((e, i) => { e.value = game.cur.cells[i] || ''; });
      (fields().find(e => !e.value) || $('check')).focus({ preventScroll: true });
    }
  };

  const statsBox = () => {
    const s = stats();
    if (!s.played) return '';
    const streak = s.last >= today() - 1 ? s.streak : 0;
    return `<div class="stats">${[[s.best === null ? '–' : time(s.best), 'שיא'], [streak, 'רצף ימים'], [s.longest, 'רצף שיא'], [s.played, 'סיבובים']].map(([v, t]) =>
      `<div><b>${v}</b><span>${t}</span></div>`).join('')}</div>`;
  };

  const homeView = () => {
    const g = daily(), date = new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
    const running = g && g.phase !== 'done';
    app.innerHTML = `<h1 class="mx hero" aria-label="Matrixle">${[...'MATRIXLE'].map((c, i) => `<span class="${['b', '', 'g', '', '', 'y', '', 'g'][i]}" aria-hidden="true">${c}</span>`).join('')}</h1>
      <div><p class="day">סיבוב ${today()}, ${date}</p>
      <p class="what">ארבע חידות מטריצות על זמן: דירוג, מערכת הומוגנית, כפל והופכית. מחר יהיו חדשות.</p></div>
      <button type="button" class="main play" id="play">${running ? 'המשך' : g ? 'לתוצאות של היום' : 'Play'}</button>
      ${running && g.phase === 'play' ? '<p class="note">התחלתם כבר היום, והשעון עדיין רץ.</p>' : ''}
      ${running ? '' : '<button type="button" class="quiet" id="practice">סיבוב אימון עם חידות אקראיות</button>'}
      ${statsBox()}`;
    $('play').onclick = () => {
      const saved = daily();
      if (!saved) return start(false);
      load(saved); view = saved.phase === 'done' ? 'results' : 'play'; render();
    };
    if ($('practice')) $('practice').onclick = () => start(true);
  };

  const splitNote = (s, p) => [s.gaveUp ? 'ויתור' : s.errors === 1 ? 'טעות אחת' : s.errors ? `${s.errors} טעויות` : 'בלי טעויות',
    isRows(p) && !s.gaveUp ? `${s.ops} פעולות שורה` : ''].filter(Boolean).join(', ');
  const resultText = () => `Matrixle #${game.day}\n⏱ ${time(total())}  ${game.splits.map(s => SQUARES[quality(s)]).join('')}\n${location.href.split(/[?#]/)[0]}`;

  const resultsView = () => {
    const full = game.splits.every(s => !s.gaveUp), solved = game.splits.filter(s => !s.gaveUp).length;
    app.innerHTML = `<section class="total"><h2>${game.practice ? 'סיבוב אימון' : `סיבוב ${game.day}`}</h2><b>${time(total())}</b>
      <p>${full ? 'כל ארבע החידות נפתרו.' : `נפתרו ${solved} מתוך 4, ולכן הזמן לא נכנס לשיא.`}</p></section>
      <ol class="splits">${puzzles.map((p, i) => { const s = game.splits[i]; return `<li><i class="q${quality(s)}"></i><span>${NAMES[p.type]}<small>${splitNote(s, p)}</small></span><b>${time(s.ms)}</b></li>`; }).join('')}</ol>
      <div class="ends">${game.practice
        ? '<button type="button" class="main" id="practice">עוד סיבוב אימון</button><button type="button" class="line" id="home">לעמוד הראשי</button>'
        : '<button type="button" class="main" id="share">העתקת התוצאה</button><button type="button" class="line" id="practice">סיבוב אימון</button>'}</div>
      <p class="say" id="say" role="status"></p>
      ${game.practice ? '' : statsBox() + '<p class="total" id="until"></p>'}`;
    $('practice').onclick = () => start(true);
    if ($('home')) $('home').onclick = goHome;
    if ($('share')) $('share').onclick = async () => {
      try { await navigator.clipboard.writeText(resultText()); say('התוצאה הועתקה. אפשר להדביק אותה בצ׳אט.', false); }
      catch { say('הדפדפן חסם את ההעתקה.'); }
    };
  };
  const goHome = () => { view = 'home'; render(); };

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
    clock.hidden = view !== 'play';
    ({ home: homeView, play: playView, results: resultsView })[view]();
    tick();
  };

  /* ---------- Events ---------- */
  let field = null; // the input the on-screen keypad types into
  app.addEventListener('focusin', e => { if (e.target.matches('input')) { field = e.target; field.select(); } });
  app.addEventListener('input', e => {
    if (e.target.id === 'factor') { ui.c = e.target.value; preview(); return; }
    e.target.className = '';
    game.cur.cells = fields().map(x => x.value); save();
  });
  app.addEventListener('submit', e => { e.preventDefault(); apply(); });

  const advance = () => {
    if (field.id === 'factor') return apply();
    const empty = fields().find(e => !e.value);
    if (empty) empty.focus(); else check();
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
    const list = fields(), i = list.indexOf(e.target), p = puzzle(), cols = p.type === 'multiply' ? p.answer[0].length : p.matrix.length;
    if (e.key === 'Enter') { e.preventDefault(); return advance(); }
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (step && list[i + step]) { e.preventDefault(); list[i + step].focus(); }
  });

  app.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.key) return press(d.key);
    if (d.kind) { ui.k = d.kind; if (ui.i === ui.j) ui.j = ui.i ? 0 : 1; return render(); }
    if (d.pick && !game.cur.reduced) {
      const row = +d.row;
      if (d.pick === 'i' && row === ui.j) ui.j = ui.i !== row ? ui.i : +!row;
      ui[d.pick] = row;
      return render();
    }
    if (d.free) {
      if (+d.free === puzzle().free) return finish(false);
      game.cur.errors++; save(); b.classList.add('bad'); b.disabled = true;
      return say('לא נכון. ספרו את העמודות שאין בהן איבר מוביל.');
    }
    if (b.id === 'undo') { game.cur.ops.pop(); save(); return render(); }
    if (b.id === 'check') return check();
    if (b.id === 'none') return noInverse();
    if (b.id === 'next') return next();
    if (b.id === 'giveup') {
      if (d.sure) return finish(true);
      d.sure = '1'; b.textContent = 'בטוח? לחיצה נוספת תציג את הפתרון';
    }
  });

  $('logo').onclick = goHome;
  $('help-open').onclick = () => $('help').showModal();
  $('help-close').onclick = () => $('help').close();
  // A tab left open overnight shows the new day when it comes back.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && view === 'home') render(); });
  setInterval(tick, 250);
  render();
}

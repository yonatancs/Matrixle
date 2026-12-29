// The pages of the event Doom's Matrixes: the card on the home page, the event's own page, and what
// comes over the whole screen: the stories, the boxes and the snap. js/app.js gives it `site`, the
// parts of the page that it works with. The event itself is in js/event.js.
globalThis.MatrixDoom = site => {
  const E = globalThis.MatrixEvent, C = globalThis.MatrixCloud, A = globalThis.MatrixAccount, V = globalThis.MatrixAvatar, W = globalThis.MatrixRewards, P = globalThis.MatrixPuzzles, S = globalThis.MatrixStory;
  const { $, app, num, nick, time, store, device, say } = site;
  const TITLE = 'Doom’s Matrixes', KIND = { reduce: 'דירוג', invert: 'הופכית', multiply: 'כפל' };

  // state: what both sides did. fighter: this player's record. Both are as the server last said, with
  // what was done here and is still on its way. Saved as 'raidEnds': matrices that ended and that the
  // server did not hear of yet, [{i, n, how, at}].
  let state = device.get('doom'), fighter = null, key = '', due = 0, asking = false, sending = null, last = '';
  let heard = !A.available; // whether the server said how the battle stands, since the page was opened
  let rewarding = false; // back from a matrix, before its prizes were shown
  let picked = null, people = null, rack = '', news = '', swapping = '', gift = false; // what is open on the page
  const phase = () => E.phase(state, C.now());
  const solving = () => E.playing(C.now()); // whether matrices can be solved, also after a side has won
  const here = () => ['home', 'doom'].includes(site.view());
  const ends = () => store.get('raidEnds') || [];
  const take = ({ fighter: f, state: s }) => {
    if (s) { state = s; device.set('doom', s); }
    if (f && !ends().length) { fighter = f; store.set('fighter', f); }
    if (!fighter) return;
    const had = site.bank(), now = E.collect(had, fighter, ['closed', 'over'].includes(phase()));
    if (now !== had) site.setBank(now);
    if (phase() === 'over' && now.owned.length > had.owned.length) gift = true;
  };

  /* ---------- Asking the server ---------- */
  const flush = () => sending = sending || (async () => {
    const user = site.who();
    for (const x of ends()) {
      let now = null;
      try { now = await E.finish(user, x); }
      catch (e) { if (e.code !== 'denied' || solving()) throw e; news = 'האיוונט נסגר לפני שהתוצאה האחרונה הגיעה.'; now = { fighter: await E.fetch(user) }; }
      if (site.who() !== user) return;
      store.set('raidEnds', ends().filter(y => y.i !== x.i || y.n !== x.n));
      if (now) take(now);
    }
  })().finally(() => { sending = null; });
  // whole: also this player's own record, and not only the numbers of both sides.
  const refresh = async whole => {
    const user = site.who(), now = phase(), was = JSON.stringify([state, fighter]);
    if (asking || !A.available) return;
    // After the end only whoever took part and did not get the small prize is still looked for.
    const owed = now === 'over' && user && !site.bank().owned.includes('doom-flag') && store.get('fought') !== 'no';
    due = Date.now() + 60e3;
    if (now === 'soon' || now === 'over' && !owed) return;
    asking = true;
    try {
      if (user) { key = key || await A.keyOf(user.name); if (ends().length) await flush(); }
      const [s, f] = await Promise.all([now === 'over' ? null : E.look(user), user && (whole || !fighter || owed) ? E.fetch(user) : null]);
      if (site.who() !== user) return;
      if (now === 'over' && !f) store.set('fought', 'no');
      heard = true; take({ state: s, fighter: f });
    } catch { due = Date.now() + 30e3; } finally { asking = false; }
    if (JSON.stringify([state, fighter]) !== was && here()) site.redraw();
    greet();
  };
  // A player came in, or the page was opened.
  const meet = () => {
    key = ''; people = null; picked = null; rack = ''; news = ''; swapping = '';
    fighter = site.who() ? store.get('fighter') : null; due = 0;
    if (site.who()) A.keyOf(site.who().name).then(k => { key = k; });
    refresh(true);
  };

  /* ---------- Drawings ---------- */
  // A matrix of made-up runes.
  const runes = (seed, rows, cols, color = '#5dff94') => {
    const r = P.random(`runes-${seed}`), w = cols * 30 + 30, h = rows * 32 + 14; let d = `M14 5H5V${h - 5}H14M${w - 14} 5H${w - 5}V${h - 5}H${w - 14}`;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const x = 30 + j * 30, y = 23 + i * 32; d += `M${x} ${y - 11}V${y + 11}`;
      for (let t = r.int(1, 3); t; t--) { const a = y + r.int(-10, 3), s = r.pick([-8, 8]); d += `M${x} ${a}L${x + s} ${a + r.pick([-6, 6])}`; }
    }
    return `<svg class="runes" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${d}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  };
  const gem = (color, lit = true) => `<svg class="gem${lit ? ' lit' : ''}" style="--c:${color}" viewBox="0 0 40 52" aria-hidden="true"><path d="M20 2L36 16L32 38L20 50L8 38L4 16Z" fill="${color}"/><path d="M20 2L26 18L20 50L14 18Z" fill="#fff" fill-opacity=".55"/><path d="M36 16L26 18L20 50L32 38Z" fill="#000" fill-opacity=".22"/><path d="M20 2L36 16L32 38L20 50L8 38L4 16ZM4 16L14 18H26L36 16" fill="none" stroke="#0b0d1e" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
  const mask = `<path d="M100 84Q122 84 124 98L120 118Q112 128 100 128Q88 128 80 118L76 98Q78 84 100 84Z" fill="#c3cddc" stroke="#0b0d1e" stroke-width="4"/><path d="M82 99L96 103L92 109H85ZM118 99L104 103L108 109H115Z" fill="#5dff94"/><path d="M90 117H110M94 113V121M100 113V121M106 113V121" stroke="#0b0d1e" stroke-width="3"/>`;
  const chest = special => { const [a, b, c] = special ? ['#6b2f9a', '#3d1660', '#ffcf3a'] : ['#2f8a4a', '#17542c', '#c3cddc']; return `<svg class="chest" viewBox="0 0 200 190" aria-hidden="true"><g class="beam"><path d="M46 88L8 -30H192L154 88Z" fill="url(#chest-light)"/></g><defs><linearGradient id="chest-light" x2="0" y2="1"><stop stop-color="${special ? '#ffe27a' : '#8dffb4'}" stop-opacity="0"/><stop offset="1" stop-color="${special ? '#ffe27a' : '#8dffb4'}" stop-opacity=".9"/></linearGradient></defs>
    <path d="M30 84H170V166Q170 176 160 176H40Q30 176 30 166Z" fill="${a}" stroke="#0b0d1e" stroke-width="5"/><path d="M30 128H170M58 86V174M142 86V174" stroke="${b}" stroke-width="7"/><g class="lid"><path d="M26 88V66Q30 36 62 34H138Q170 36 174 66V88Z" fill="${a}" stroke="#0b0d1e" stroke-width="5"/><path d="M58 37V86M142 37V86" stroke="${b}" stroke-width="7"/><path d="M26 74H174V90H26Z" fill="${c}" stroke="#0b0d1e" stroke-width="4"/></g><g class="seal">${mask}</g></svg>`; };

  /* ---------- Times ---------- */
  const DAY = 86400e3, two = n => String(n).padStart(2, '0');
  const splitTime = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]; };
  // The countdown is a matrix of one row, of course.
  const countdown = to => `<div class="mx count" role="timer" data-until="${to}">${['ימים', 'שעות', 'דקות', 'שניות'].map((t, i) => `<span><b>${two(splitTime(to - C.now())[i])}</b><small>${t}</small></span>`).join('')}</div>`;
  // Text that counts down by itself.
  const left = to => `<bdi dir="ltr" data-left="${to}">${time(Math.max(0, to - C.now()))}</bdi>`;
  // At every tick of the page. Moves from one part of the event to the next when its time comes.
  const tick = () => {
    const at = C.now(), now = `${phase()} ${solving()}`;
    if (now !== last) { const first = !last; last = now; if (!first) { due = 0; refresh(true); if (here()) site.redraw(); } }
    for (const e of app.querySelectorAll('[data-until]')) { const t = splitTime(e.dataset.until - at); e.querySelectorAll('b').forEach((b, i) => { if (b.textContent !== two(t[i])) b.textContent = two(t[i]); }); }
    let done = false;
    for (const e of app.querySelectorAll('[data-left]')) { const ms = e.dataset.left - at; if (ms <= 0) done = done || !e.dataset.over; e.textContent = ms > 0 || !e.dataset.over ? time(Math.max(0, ms)) : `+${time(-ms)}`; }
    if (done && site.view() === 'doom') site.redraw();
    greet();
  };
  // Every so often, while someone is here.
  const beat = () => { if (Date.now() > due && !document.hidden && !site.idle() && (here() || ends().length)) refresh(); };

  /* ---------- Over the whole screen ---------- */
  const open = (cls, label, html, press) => {
    const box = document.createElement('div'), before = document.activeElement;
    box.className = `doomed ${cls}`; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', label); box.innerHTML = html;
    document.body.append(box); document.documentElement.classList.add('in-doom');
    const close = () => { box.remove(); document.documentElement.classList.remove('in-doom'); if (before && before.isConnected) before.focus({ preventScroll: true }); };
    const focus = () => { const b = box.querySelector('button.main') || box.querySelector('button'); if (b) b.focus({ preventScroll: true }); };
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (b) press(b, close, focus); });
    box.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const list = [...box.querySelectorAll('button:not(:disabled)')], i = list.indexOf(document.activeElement); e.preventDefault();
      if (list.length) list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length].focus();
    });
    focus();
    return { box, close, focus };
  };
  const play = (lists, end, done = () => {}) => S.open({ lists, last: end, done });
  const ending = () => (E.winner(state) === 'hero' ? 'saved' : 'lost');
  // The story comes up once for everyone who enters: the opening while the event is on, and then the end.
  const greet = () => {
    const now = phase();
    if (now !== 'open' && now !== 'closed' || device.get('doomSaw') === now || !heard || rewarding || !site.free() || document.querySelector('.story, .doomed, dialog[open]')) return;
    if (now === 'closed' && !state) return; // who won is not known
    const begun = now === 'open';
    open('gate', TITLE, `<img src="img/doom.jpg" alt=""><div><h2 dir="ltr">${TITLE}</h2><p>${begun ? 'האיוונט התחיל. לפני הקרב, כדאי לדעת איך הכול התחיל.' : 'הקרב על גורל היקום הוכרע. רוצים לראות איך זה נגמר?'}</p>
      <button type="button" class="main" data-a="watch">${begun ? 'לסיפור' : 'לסיום'}</button><button type="button" class="quiet" data-a="skip">דילוג</button></div>`, (b, close) => {
      device.set('doomSaw', now); close();
      const on = () => { if (site.free()) site.go('doom'); };
      if (b.dataset.a === 'watch') play([begun ? 'open' : ending()], begun ? 'לקרב' : 'סיום', on); else on();
    });
  };

  const rarity = id => W.item(id).box;
  const wear = id => ({ ...site.bank(), [W.item(id).kind]: id });
  // Shows what was won, one thing after the other. queue: 'stone:0' or the names of boxes.
  const celebrate = queue => new Promise(done => {
    if (!queue.length) return done();
    let rest = [...queue], found = null;
    const last = () => rest.length === 1;
    const page = () => {
      const x = rest[0];
      if (x.startsWith('stone:')) { const t = E.STONES[+x.slice(6)]; return `<div class="won">${gem(t.color)}<h2>${t.name} שלכם!</h2><button type="button" class="main" data-a="next">${last() ? 'המשך' : 'לתיבה'}</button></div>`; }
      const kind = E.typeOf(x), special = kind === 'special';
      if (!found) return `<div class="won"><button type="button" class="bare" data-a="open" aria-label="לפתיחת התיבה">${chest(special)}</button><h2>${E.BOXES[kind].name}</h2><p>${E.BOXES[kind].items} פריטים${special ? ', עם סיכוי גדול יותר לנדירים' : ''}</p><button type="button" class="main" data-a="open">לפתיחה</button></div>`;
      return `<div class="won"><ul class="loot">${found.map(({ id, n, points }, i) => { const t = W.item(id); return `<li class="${t.box}" style="--i:${i}">${V.draw(wear(id), { plain: true, mood: 'happy' })}<em>${W.RARITY[t.box]}</em><b>${t.name}</b><small>${n === 1 ? 'חדש' : n === 3 ? 'עותק שלישי: בוחרים נקודות או החלפה' : `כבר יש לכם: ‎+${points} נקודות דום`}</small></li>`; }).join('')}</ul><button type="button" class="main" data-a="next">${last() ? 'סגירה' : 'הלאה'}</button></div>`;
    };
    const { box, focus } = open('', 'מה קיבלתם', page(), (b, close) => {
      if (b.dataset.a === 'open') {
        if (box.classList.contains('opening')) return;
        const [bank, list] = E.open(site.bank(), key, rest[0]); site.setBank(bank); found = list;
        box.classList.add('opening'); boom(0.25);
        setTimeout(() => { box.classList.remove('opening'); box.innerHTML = page(); focus(); }, calm() ? 0 : 1100);
        return;
      }
      rest = rest.slice(1); found = null;
      if (rest.length) { box.innerHTML = page(); return focus(); }
      close(); if (here()) site.redraw(); done();
    });
  });
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // A deep sound. snap: with a click of fingers before it.
  const boom = (loud = 0.6, snap = false) => {
    try {
      const Sound = globalThis.AudioContext || globalThis.webkitAudioContext, ctx = new Sound(), t = ctx.currentTime + 0.02, out = ctx.createGain(); out.gain.value = loud; out.connect(ctx.destination);
      const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
      const burst = (at, len, low, g) => { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), n = ctx.createGain(); s.buffer = hiss; f.type = low ? 'lowpass' : 'highpass'; f.frequency.value = low || 1800; n.gain.setValueAtTime(g, at); n.gain.exponentialRampToValueAtTime(0.001, at + len); s.connect(f).connect(n).connect(out); s.start(at); s.stop(at + len); };
      if (snap) burst(t, 0.09, 0, 0.9);
      const at = t + (snap ? 0.05 : 0), o = ctx.createOscillator(), n = ctx.createGain(); o.frequency.setValueAtTime(110, at); o.frequency.exponentialRampToValueAtTime(28, at + 1.4); n.gain.setValueAtTime(0.9, at); n.gain.exponentialRampToValueAtTime(0.001, at + 1.7); o.connect(n).connect(out); o.start(at); o.stop(at + 1.8); burst(at, 1.6, 320, 0.8);
      setTimeout(() => ctx.close(), 2600);
    } catch { /* without a sound */ }
  };
  // The snap: the gauntlet from the story, a shaking screen, and the piece that comes out.
  const snapShow = async side => {
    const [id, from, to] = side === 'hero' ? ['h8', 9.1, 14.1] : ['d8', 7.4, 14.6], { box, close } = open('snap', 'הנקישה', '<canvas></canvas><i class="flash"></i>', () => {}), canvas = box.querySelector('canvas'), flash = box.querySelector('.flash');
    const shake = () => { if (!calm()) { box.classList.add('shake'); if (navigator.vibrate) navigator.vibrate([60, 40, 300]); } };
    try {
      await S.load();
      const stage = S.stage(canvas); stage.size(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 1.5)); stage.frame(id, from);
      await new Promise(done => {
        let begin = 0, hit = false;
        const step = now => {
          begin = begin || now; const t = from + (now - begin) / 1000;
          if (!hit && t > from + 2.35) { hit = true; boom(0.7, true); shake(); }
          const c = stage.frame(id, Math.min(t, to)); canvas.style.opacity = 1 - c.fade; flash.style.opacity = c.flash; flash.style.background = c.color;
          if (t < to) requestAnimationFrame(step); else done();
        };
        requestAnimationFrame(step);
      });
      stage.close();
    } catch { boom(0.7, true); shake(); box.classList.add('plain'); await new Promise(f => setTimeout(f, 1600)); }
    close();
  };

  /* ---------- Playing for a stone ---------- */
  const stones = () => (fighter ? E.stonesOf(fighter) : []);
  const local = at => Date.now() - (C.now() - at); // a time of the server, by the clock of this device
  const enter = (i, mode) => {
    const x = stones()[i], saved = store.get('raid');
    picked = null;
    if (saved && saved.raid.i === i && saved.raid.n === x.n && saved.phase === 'play') { saved.cur.start = local(x.at); site.play(saved); }
    else site.play({ v: 2, day: site.today(), practice: true, raid: { i, n: x.n, at: x.at }, seed: E.seed(key, i, x.n), splits: [], cur: { ...site.fresh(mode), start: local(x.at) }, phase: 'play' });
  };
  // The matrix ended. how: undefined when it was solved. Returns 'stone', 'late' or 'out'.
  const ended = ({ i, n }, ms, how) => {
    const result = how ? 'out' : E.inTime(i, ms) ? 'stone' : 'late', x = { i, n, how: result, at: C.now() }, now = E.STEPS.finish(i, n, result, x.at)(fighter, state || E.START);
    if (now) { [fighter, state] = now; store.set('fighter', fighter); }
    store.set('raidEnds', [...ends(), x]); store.drop('raid');
    flush().catch(() => { due = 0; });
    return result;
  };
  // Back from the matrix to the event, with what it gave.
  const back = ({ i, n }) => {
    rewarding = true; site.go('doom'); take({});
    const got = stones()[i].got, boxes = E.waiting(fighter, site.bank());
    celebrate(got || boxes.includes(`l${i}-${n}`) ? [...(got ? [`stone:${i}`] : []), ...boxes] : []).then(() => { rewarding = false; greet(); });
  };
  const taskOf = i => { const { type, size } = P.RAIDS[i]; return `${KIND[type]} <bdi dir="ltr">${size}×${size}</bdi>`; };

  /* ---------- Pages ---------- */
  const button = (act, text, cls = 'main', more = '') => `<button type="button" class="${cls}" data-doom="${act}"${more}>${text}</button>`;
  const banner = (text, inside = '') => `<section class="doom-card"><div class="scene"><img src="img/doom.jpg" width="1200" height="720" alt="דום מטיל כישופים מול טל קינן הישן, ומסביבם שש אבני האינסוף ומטריצות של רונות"><h2 dir="ltr">${TITLE}</h2></div><div class="under"><p>${text}</p>${inside}</div></section>`;
  const gauge = () => {
    const s = state || E.START;
    return `<section class="sides" aria-label="מצב הקרב">${Object.entries(E.SIDES).map(([k, name]) => `<div class="for-${k}${fighter && fighter.side === k ? ' ours' : ''}"><b>${name}</b><div class="bits" role="img" aria-label="${s[`${k}Pieces`]} חתיכות מתוך ${E.GOAL}">${Array.from({ length: E.GOAL }, (_, i) => gem(i < s[`${k}Pieces`] ? (k === 'hero' ? '#ffd968' : '#2c1f4a') : '#3a4060', i < s[`${k}Pieces`])).join('')}</div><small>${s[k] === 1 ? 'לוחם אחד' : `${s[k]} לוחמים`}, ${s[`${k}Stones`] === 1 ? 'אבן אחת' : `${s[`${k}Stones`]} אבנים`}</small></div>`).join('')}</section>`;
  };
  // On the home page.
  const card = () => {
    const now = phase();
    if (now === 'over') return gift ? `<section class="panel third">${V.draw(wear('doom-flag'), { plain: true, mood: 'happy' })}<div><p><b>פרס השתתפות</b> ב־${TITLE}: דגלון של דום. תודה שנלחמתם.</p><button type="button" class="line" data-rack="hold">לחנות</button></div></section>` : '';
    if (now === 'soon') return banner('הקרב על גורל היקום מתחיל ביום שלישי, 29.12, ב־14:30.', `${countdown(E.TIMES.open)}${A.available && !site.who() ? '<p>כדי להילחם צריך חשבון, ואפשר לפתוח אותו כבר עכשיו.</p><button type="button" class="line" id="to-account">פתיחת חשבון</button>' : ''}`);
    const mine = !fighter ? '' : fighter.piece ? (now === 'open' ? 'השגתם את החתיכה שלכם.' : '') : `יש לכם ${fighter.stones} מתוך ${E.STONES.length} אבנים.`, more = now === 'closed' && solving() && !(fighter && fighter.piece);
    return banner(now === 'open' ? mine || 'האיוונט התחיל. שש מטריצות, שש אבנים, שתי קבוצות.' : `${E.winner(state) === 'hero' ? 'טל קינן התעורר והיקומים ניצלו' : 'דום ניצח, והיקום שלו'}.${more ? ` ${mine || 'עוד לא פתרתם?'} המטריצות פתוחות עד יום חמישי ב־20:00, בשביל התיבות והפרסים.` : ''}`, `${gauge()}${button('enter', now === 'open' ? (fighter ? 'חזרה לקרב' : 'להצטרף לקרב') : more ? 'למטריצות ולתיבות' : 'לסיום ולתיבות')}`);
  };

  const status = (x, i, busy) => {
    const wait = E.wait(x, C.now()), { minutes } = E.STONES[i];
    if (x.got) return '<span class="has">שלכם</span>';
    if (E.running(x)) return `${button(`go:${i}`, 'להמשיך')}<small>${left(x.at + minutes * 60e3).replace('<bdi', '<bdi data-over="1"')}</small>`;
    if (wait) return `<small>מטריצה חדשה בעוד ${left(x.out + E.REST)}</small>`;
    return button(`pick:${i}`, 'להתחיל', 'line', busy ? ' disabled' : '');
  };
  const board = () => {
    const list = stones(), busy = list.some(E.running);
    return `<ul class="stones">${E.STONES.map((t, i) => `<li class="${list[i].got ? 'got' : ''}">${gem(t.color, list[i].got)}<b>${t.name}</b><span>${taskOf(i)}, ${t.minutes} דקות</span>${status(list[i], i, busy)}</li>`).join('')}</ul>`;
  };
  const chooser = () => {
    if (picked === null) return '';
    const t = E.STONES[picked], product = P.RAIDS[picked].type === 'multiply';
    return `<section class="panel start"><h3>${t.name}: ${taskOf(picked)}</h3>
      <p>השעון מתחיל מיד ולא נעצר, גם אם יוצאים מהאתר. יש ${t.minutes} דקות ותשובה אחת. אחרי הזמן אפשר להמשיך, אבל תשובה נכונה שווה אז רק תיבה, בלי אבן. אחרי טעות או ויתור מחכים 10 דקות למטריצה חדשה.</p>
      ${product ? button('begin:computer', 'להתחיל') : `<p><b>איך פותרים?</b></p><div class="ways">${Object.entries(site.MODES).map(([k, name]) => `<button type="button" data-doom="begin:${k}"><b>${name}</b><span>${site.HOW[k]}</span></button>`).join('')}</div>`}
      ${button('pick:', 'ביטול', 'quiet')}</section>`;
  };
  const readyBox = () => (fighter.stones === E.STONES.length && !fighter.piece ? `<section class="panel boxes ready">${V.draw(wear('gauntlet6'), { plain: true, mood: 'happy' })}<p><b>כל שש האבנים אצלכם.</b> הכפפה מוכנה.</p>${button('snap', 'לנקוש באצבעות', 'main play')}</section>` : '');
  // For whoever did not finish by the time a side won.
  const extra = user => {
    const about = 'הקרב הוכרע, אבל המטריצות פתוחות עד יום חמישי ב־20:00. כל פתרון בזמן נותן אבן ותיבה, שלוש אבנים נותנות תיבה מיוחדת, ושש אבנים נותנות נקישה, את הכפפה ועוד תיבה מיוחדת. מד הקבוצות כבר לא משתנה.';
    return `<section class="total"><h2>עוד אפשר לזכות</h2><p>${about}</p></section>${fighter ? `${readyBox()}${chooser()}${board()}`
      : user ? button('join', 'לפתור ולזכות', 'main play') : '<p class="note once">בשביל לשמור את הפרסים צריך חשבון.</p><button type="button" class="main play" id="to-account">הרשמה או כניסה</button>'}`;
  };
  const boxesText = n => (n === 1 ? 'תיבה אחת' : `${n} תיבות`);
  // [the boxes and third copies that wait for the player, the Doom points]
  const goods = () => {
    const bank = site.bank(), wait = E.waiting(fighter, bank), third = E.thirds(bank)[0];
    const choice = () => {
      const t = W.item(third), list = E.swaps(bank, third);
      return `<div class="third">${V.draw(wear(third), { plain: true, mood: 'happy' })}<div><p>יש לכם עותק שלישי של <b>${t.name}</b> (${W.RARITY[t.box]}). מה לעשות איתו?</p>${button(`points:${third}`, `‎+${E.EXTRA[t.box][1]} נקודות דום`)}${list.length ? button(`swap:${swapping === third ? '' : third}`, 'להחליף בפריט אחר', 'line') : ''}</div></div>
        ${swapping === third ? `<ul class="skins wear">${list.map(id => `<li class="${t.box}">${V.draw(wear(id), { plain: true, mood: 'happy' })}<b>${W.item(id).name}</b>${button(`swapto:${id}`, 'את זה', 'line')}</li>`).join('')}</ul>` : ''}`;
    };
    return [`${wait.length ? `<section class="panel boxes">${chest(E.typeOf(wait[0]) === 'special')}<p>${wait.length === 1 ? 'מחכה לכם תיבה' : `מחכות לכם ${wait.length} תיבות`}.</p>${button('open', 'לפתיחה')}</section>` : ''}
      ${third ? `<section class="panel">${choice()}</section>` : ''}`,
      `<section class="panel purse"><p><b>${num(bank.doom)}</b> נקודות דום<small>מקבלים אותן על פריטים כפולים. ${boxesText(1)} עולה ${E.PRICE}.</small></p>${button('buy', `קניית תיבה ב־${E.PRICE}`, 'main', E.buyable(bank) ? '' : ' disabled')}</section>`];
  };
  // Everything there is in the boxes, one kind at a time.
  const RACKS = { color: 'צבע', hat: 'כובעים', face: 'פנים', clothes: 'בגדים', hold: 'ביד' };
  const catalogue = () => {
    const bank = site.bank(), all = Object.values(E.POOL).flat(), chance = E.BOXES;
    const item = t => { const has = W.owns(bank, t), on = bank[t.kind] === t.id; return `<li class="${t.box || 'gift'}${has ? '' : ' locked'}">${V.draw(wear(t.id), { plain: true, mood: 'happy' })}<em>${t.box ? W.RARITY[t.box] : 'פרס'}</em><b>${t.name}</b>${has ? `<button type="button" class="line" data-use="${t.id}"${on ? ' disabled' : ''}>${on ? 'בשימוש' : 'ללבוש'}</button>` : '<small>עוד לא אצלכם</small>'}</li>`; };
    return `<section class="catalogue"><h3>הפריטים</h3><p class="note">יש לכם ${all.filter(id => bank.owned.includes(id)).length} מתוך ${all.length}. ${Object.values(chance).map(({ name, items, chance: c }) => `ב${name}: ${items} פריטים, ${Object.entries(c).map(([k, n]) => `<bdi dir="ltr">${W.RARITY[k]} ${n}%</bdi>`).join(', ')}`).join('. ')}.</p>
      <div class="modes racks" role="group" aria-label="סוגי פריטים">${Object.entries(RACKS).map(([k, t]) => button(`rack:${rack === k ? '' : k}`, t, '', ` aria-pressed="${rack === k}"`)).join('')}</div>
      ${rack ? `<ul class="skins wear">${W.ITEMS.filter(t => t.kind === rack && (t.box || t.gift && W.owns(bank, t))).map(item).join('')}</ul>` : ''}</section>`;
  };
  const crowd = () => `<section><h3>מי בקרב</h3>${!people ? button('people', 'להראות את שתי הקבוצות', 'line') : people === 'wait' ? site.dots : `<div class="armies">${Object.entries(E.SIDES).map(([k, name]) => `<div class="for-${k}"><b>${name}</b><ul>${people.filter(x => x.side === k).map(x => `<li>${nick(x.name)}<small>${x.piece ? 'חתיכה' : x.stones === 1 ? 'אבן אחת' : `${x.stones} אבנים`}</small></li>`).join('') || '<li><small>עוד אין</small></li>'}</ul></div>`).join('')}</div>`}</section>`;
  const watchAgain = now => `<div class="foot">${button('story', now === 'open' ? 'סיפור הרקע' : 'לסרטון הסיום', 'quiet')}${fighter ? button('brief', 'איך משחקים בצד שלי', 'quiet') : ''}</div>
    <p class="note once">קול הקריין נוצר בעזרת Phonikud.</p>`;

  const view = () => {
    const now = phase(), user = site.who(), line = '<p class="say" id="say" role="status"></p>';
    if (now === 'soon' || now === 'over') { app.innerHTML = `${card() || `<section class="total"><h2>${TITLE}</h2><p>האיוונט נגמר. מה שזכיתם בו נשאר שלכם, בחנות.</p></section>`}<button type="button" class="line" id="home">לעמוד הראשי</button>`; $('home').onclick = () => site.go('home'); return; }
    const head = `<section class="doom-head">${runes(3, 3, 2)}<div><h2 dir="ltr">${TITLE}</h2><p>${fighter ? `${now === 'open' ? 'אתם נלחמים לצד' : 'אתם בצד של'} ${fighter.side === 'hero' ? 'טל קינן' : 'דום'}` : 'הקרב על גורל היקום'}</p></div>${runes(8, 3, 2, '#ffd36a')}</section>`;
    if (now === 'closed') {
      const saved = E.winner(state) === 'hero', prized = site.bank().owned.includes('doom-flag') && fighter;
      app.innerHTML = `${head}<section class="total"><h2>${saved ? 'היקומים ניצלו!' : 'היקום של דום'}</h2><p>${saved ? 'טל קינן התעורר משנתו.' : 'טל קינן הושמד לנצח.'}${fighter ? (fighter.side === E.winner(state) ? ' הצד שלכם ניצח.' : ' הפעם הצד השני ניצח.') : ''}</p></section>${gauge()}
        ${button('story', 'לסרטון הסיום')}${prized ? `<section class="panel third">${V.draw(wear('doom-flag'), { plain: true, mood: 'happy' })}<div><p><b>פרס השתתפות:</b> דגלון של דום ו־${E.PRIZE} נקודות דום. תודה שנלחמתם.</p><button type="button" class="line" data-use="doom-flag"${site.bank().hold === 'doom-flag' ? ' disabled' : ''}>${site.bank().hold === 'doom-flag' ? 'בשימוש' : 'ללבוש'}</button></div></section>` : ''}
        ${line}${fighter ? goods()[0] : ''}${solving() && !(fighter && fighter.piece) ? extra(user) : ''}${fighter ? goods()[1] : ''}<p class="note once">התיבות ונקודות הדום פתוחות עד שבת ב־12:00. עוד ${left(E.TIMES.end)}.</p>
        ${catalogue()}${user ? crowd() : ''}<div class="foot">${button('opening', 'סיפור הרקע', 'quiet')}${fighter ? button('brief', 'איך משחקים בצד שלי', 'quiet') : ''}</div><p class="note once">קול הקריין נוצר בעזרת Phonikud.</p>`;
    } else if (!fighter) {
      app.innerHTML = `${head}${gauge()}<section class="total"><p>מחלקים אתכם לאחת משתי הקבוצות, שווה בשווה. כל לוחם פותר שש מטריצות קשות מאוד, אוסף שש אבני אינסוף, נוקש באצבעות ומקבל חתיכה אחת של טל קינן. הקבוצה הראשונה עם ${E.GOAL} חתיכות מנצחת.</p></section>
        ${user ? button('join', 'להצטרף לקרב', 'main play') : '<p class="note once">בשביל להילחם צריך חשבון.</p><button type="button" class="main play" id="to-account">הרשמה או כניסה</button>'}${line}${catalogue()}${watchAgain(now)}`;
    } else {
      app.innerHTML = `${head}${gauge()}${line}
        ${readyBox()}
        ${fighter.piece ? `<section class="panel boxes">${gem(fighter.side === 'hero' ? '#ffd968' : '#2c1f4a')}<p><b>${fighter.side === 'hero' ? 'החתיכה הזוהרת שלכם שמורה.' : 'קרעתם את החתיכה וכישפתם אותה.'}</b> עכשיו הכול תלוי בחברים לקבוצה.</p></section>` : ''}
        ${goods()[0]}${chooser()}${board()}${goods()[1]}
        <p class="note once">האיוונט נסגר ביום חמישי ב־20:00, או כשקבוצה אחת מגיעה ל־${E.GOAL} חתיכות.</p>
        ${catalogue()}${crowd()}${watchAgain(now)}`;
    }
    if (news) { say(news, false); news = ''; }
  };

  const press = b => {
    const [act, x] = b.dataset.doom.split(':'), again = () => { site.redraw(); const same = app.querySelector(`[data-doom^="${act}"]`); if (same) same.focus({ preventScroll: true }); };
    if (act === 'enter') { site.go('doom'); return refresh(true); }
    if (act === 'story') return play([phase() === 'open' ? 'open' : ending()], 'סיום');
    if (act === 'opening') return play(['open'], 'סיום');
    if (act === 'brief') return play([fighter.side === 'hero' ? 'heroes' : 'doom'], 'סיום');
    if (act === 'rack') { rack = x; return again(); }
    if (act === 'pick') { picked = x === '' ? null : +x; site.redraw(); const el = app.querySelector(picked === null ? '.stones' : '.start'); if (el) el.scrollIntoView({ block: 'center' }); return; }
    if (act === 'go') return enter(+x);
    if (act === 'open') return celebrate(E.waiting(fighter, site.bank()));
    if (act === 'buy') { site.setBank(E.buy(site.bank())); return celebrate(E.waiting(fighter, site.bank())); }
    if (act === 'points') { site.setBank(E.settle(site.bank(), x)); return again(); }
    if (act === 'swap') { swapping = x; return again(); }
    if (act === 'swapto') { site.setBank(E.settle(site.bank(), swapping, x)); swapping = ''; site.redraw(); return say(`${W.item(x).name} אצלכם.`, false); }
    site.doing(b, async user => {
      key = key || await A.keyOf(user.name);
      if (act === 'people') { people = await E.people(user); return site.redraw(); }
      if (act === 'join') {
        const now = await E.join(user, site.look()); if (site.who() !== user) return;
        if (!now) throw Object.assign(new Error('closed'), { code: 'closed' });
        take(now); people = null; site.redraw();
        if (phase() !== 'open') { const el = app.querySelector('.stones'); return el && el.scrollIntoView({ block: 'center' }); }
        return play([fighter.side === 'hero' ? 'heroes' : 'doom'], 'לקרב');
      }
      if (ends().length) await flush();
      if (act === 'begin') {
        const i = picked, now = await E.begin(user, i); if (site.who() !== user) return;
        take(now);
        if (!E.running(stones()[i])) { picked = null; site.redraw(); return say('אי אפשר להתחיל את המטריצה הזאת עכשיו.'); }
        return enter(i, x);
      }
      if (act === 'snap') {
        const now = await E.snap(user); if (site.who() !== user) return;
        take(now);
        if (!fighter.piece) { site.redraw(); return say('אי אפשר לנקוש עכשיו.'); }
        await snapShow(fighter.side); await celebrate(E.waiting(fighter, site.bank())); site.redraw(); greet();
      }
    });
  };

  return { meet, refresh, tick, beat, card, view, press, ended, back, phase, KEYS: ['fighter', 'raid', 'raidEnds', 'fought'] };
};

// The lessons: each one defines its subject, shows it in a figure that can be operated, explains
// why it works, and ends with a question. The page gives its own drawing helpers to it.
globalThis.MatrixLearn = ({ matrix, formula }) => {
  const M = globalThis.MatrixMath;
  const f = text => `<bdi class="f" dir="ltr">${text}</bdi>`;
  const { fmt } = M, X = ['x', 'y', 'z', 'w'];
  const opText = op => formula({ ...op, c: op.c && fmt(op.c) });

  // One term of an equation, such as "− 2y". first: nothing comes before it.
  const term = (x, name, first) => {
    if (!x.n) return '';
    const size = fmt(M.F(Math.abs(x.n), x.d)), sign = x.n < 0 ? '−' : first ? '' : '+';
    return `${sign}${first ? '' : ' '}${size === '1' ? '' : x.d > 1 ? `(${size})` : size}${name}`;
  };
  const equation = row => {
    const terms = row.slice(0, -1).reduce((list, x, j) => { const t = term(x, X[j], !list.length); return t ? [...list, t] : list; }, []);
    return `${terms.join(' ') || '0'} = ${fmt(row[row.length - 1])}`;
  };
  const equations = (A, mark) => `<div class="eqs" dir="ltr">${A.map((r, i) => `<p class="${mark ? `r${i + 1}` : ''}">${mark ? `<b>R${i + 1}</b> ` : ''}${equation(r)}</p>`).join('')}</div>`;

  /* ---------- Drawing on a plane ---------- */
  const LO = -1.4, HI = 5.4, SIZE = 260;
  const px = x => ((x - LO) / (HI - LO)) * SIZE, py = y => SIZE - px(y);
  const ticks = [0, 1, 2, 3, 4, 5];
  const plane = (inside, label) => `<svg viewBox="0 0 ${SIZE} ${SIZE}" role="img" aria-label="${label}">
    ${ticks.map(t => `<path class="${t ? 'gridline' : 'axis'}" d="M${px(t)} 0V${SIZE}M0 ${py(t)}H${SIZE}"/>`).join('')}
    ${[1, 2, 3, 4, 5].map(t => `<text class="tick" x="${px(t)}" y="${py(0) + 14}">${t}</text><text class="tick" x="${px(0) - 9}" y="${py(t) + 4}">${t}</text>`).join('')}${inside}</svg>`;
  // The line of the equation ax + by = c inside the picture.
  const line = (row, i) => {
    const [a, b, c] = row.map(x => x.n / x.d), points = [];
    if (!a && !b) return '';
    const add = (x, y) => { if (x >= LO - 1e-9 && x <= HI + 1e-9 && y >= LO - 1e-9 && y <= HI + 1e-9 && !points.some(p => Math.hypot(p[0] - x, p[1] - y) < 1e-6)) points.push([x, y]); };
    for (const e of [LO, HI]) { if (b) add(e, (c - a * e) / b); if (a) add((c - b * e) / a, e); }
    if (points.length < 2) return '';
    const [p, q] = points.sort((s, t) => s[0] - t[0] || s[1] - t[1]);
    // The name stands near one end: R1 near the first, R2 near the last, so they stay apart.
    const at = i ? 0.9 : 0.1, x = px(p[0] + (q[0] - p[0]) * at), y = py(p[1] + (q[1] - p[1]) * at), len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const up = q[1] < p[1] ? -1 : 1, nx = (up * (q[1] - p[1]) * 15) / len, ny = (up * (q[0] - p[0]) * 15) / len; // to the right of the line
    return `<path class="line${i + 1}" d="M${px(p[0])} ${py(p[1])}L${px(q[0])} ${py(q[1])}"/><text class="name${i + 1}" x="${x + nx}" y="${y + ny + 5}">R${i + 1}</text>`;
  };
  const dot = (x, y, cls = 'dot') => `<circle class="${cls}" cx="${px(x)}" cy="${py(y)}" r="6"/>`;

  /* ---------- State of the figures ---------- */
  const SYSTEM = M.toF([[2, 1, 5], [1, -1, 1]]);
  const fresh = () => ({ cell: [0, 0], ops: [], sample: 0, step: 0, asample: 0, astep: 0, count: 'one', t: 1, product: [0, 0], shape: 'yes', moved: 0, answer: null });
  let s = fresh();
  const button = (code, text, { on, off, cls = 'line' } = {}) => `<button type="button" class="${cls}" data-learn="${code}"${on === undefined ? '' : ` aria-pressed="${on}"`}${off ? ' disabled' : ''}>${text}</button>`;

  /* ---------- Figures: each returns its HTML from the state ---------- */
  // Reduces a matrix one operation at a time, and says at each step what was done, why, and by how much.
  const walk = (A0, split) => {
    const list = [{ A: M.toF(A0) }];
    for (const op of M.rref(A0, split).ops) {
      const { A } = list[list.length - 1], lead = r => A[r].findIndex(x => x.n) + 1, B = M.rowOp(A, op);
      let why;
      if (op.k === 'swap') why = `מביאים לשורה ${op.i + 1} שורה שאפשר להתחיל ממנה: בעמודה ${lead(op.j)} שלה יש ${f(fmt(A[op.j][lead(op.j) - 1]))}.`;
      else if (op.k === 'scale') { const x = A[op.i][lead(op.i) - 1]; why = `רוצים שהאיבר המוביל יהיה 1. עכשיו הוא ${f(fmt(x))}, ולכן כופלים את השורה ב־${f(fmt(op.c))}.`; }
      else { const c = lead(op.j) - 1, x = A[op.i][c]; why = `רוצים 0 בשורה ${op.i + 1}, ${op.i > op.j ? 'מתחת' : 'מעל'} לאיבר המוביל של ${f(`R${op.j + 1}`)}. יש שם ${f(fmt(x))}, ולכן ${x.n > 0 ? 'מחסירים' : 'מוסיפים'} את ${f(`R${op.j + 1}`)} ${Math.abs(x.n) === 1 && x.d === 1 ? 'פעם אחת' : `${f(fmt(M.F(Math.abs(x.n), x.d)))} פעמים`}.`; }
      list.push({ A: B, op, why });
    }
    return list;
  };
  const SAMPLES = [
    ['רגילה', [[1, 2, 1, 4], [2, 5, 1, 9], [1, 1, 3, 5]], 3, 'סיימנו. מכל שורה קוראים נעלם אחד.'],
    ['עם החלפה ושבר', [[0, 2, 4], [2, 6, 10]], 2, 'סיימנו. מכל שורה קוראים נעלם אחד.'],
    ['עם נעלם חופשי', [[1, 2, 1, 3], [2, 4, 3, 8]], 3, f('y') + ' נשאר בלי איבר מוביל. הוא חופשי, ולכן יש אינסוף פתרונות. על זה בשיעור הבא.'],
  ];
  const INVERSES = [
    ['יש הופכית', [[2, 1], [1, 1]], `משמאל ${f('I')}, ולכן מימין ${f('A⁻¹')}.`],
    ['אין הופכית', [[2, 1], [2, 1]], `משמאל נשארה שורת אפסים, ולכן אי אפשר להגיע ל־${f('I')}. אין הופכית.`],
  ];
  const stepper = (list, step, split, key, end, side) => {
    const { A, op, why } = list[step], last = step === list.length - 1;
    return `<div class="pair">${matrix(A, i => (op && (op.i === i || op.k === 'swap' && op.j === i) ? 'to' : op && op.k === 'add' && op.j === i ? 'from' : ''), split)}${side ? equations(A) : ''}</div>
      <p class="move">${op ? f(opText(op)) : 'מתחילים'}</p><p class="tell">${op ? why : 'לוחצים ״הבא״ כדי לדרג צעד אחר צעד.'}${last ? ` <b>${end}</b>` : ''}</p>
      <div class="ctl">${button(`${key}:-1`, 'הקודם', { off: !step })}<span>${f(`${step} / ${list.length - 1}`)}</span>${button(`${key}:1`, 'הבא', { off: last, cls: 'main' })}</div>`;
  };
  const tabs = (key, names, now) => `<div class="modes">${names.map((t, i) => button(`${key}:${i}`, t, { on: i === now, cls: '' })).join('')}</div>`;

  const COUNTS = {
    one: ['פתרון אחד', [[1, 1, 3], [1, -1, 1]], 'הקווים נחתכים בנקודה אחת. במטריצה המדורגת לכל נעלם יש איבר מוביל, ולכן לכל נעלם יש ערך אחד.'],
    none: ['אין פתרון', [[1, 1, 3], [2, 2, 2]], `הקווים מקבילים ולא נפגשים. במטריצה המדורגת יש שורה שאומרת ${f('0 = 1')}, וזה אף פעם לא נכון.`],
    many: ['אינסוף', [[1, 1, 3], [2, 2, 6]], `זה אותו קו פעמיים, וכל נקודה עליו היא פתרון. במטריצה המדורגת נשארה שורה שאומרת ${f('0 = 0')}, והיא לא מוסיפה מידע.`],
  };
  const PLANE_OPS = [{ k: 'add', i: 0, j: 1, c: M.F(1) }, { k: 'add', i: 1, j: 0, c: M.F(-1) }, { k: 'scale', i: 1, c: M.F(2) }, { k: 'swap', i: 0, j: 1 }];
  const undoOf = op => (op.k === 'add' ? { ...op, c: M.neg(op.c) } : op.k === 'scale' ? { ...op, c: M.div(M.F(1), op.c) } : op);
  const BUY = [[2, 1], [1, 3]], PRICE = [[3, 4], [5, 2]], PAY = M.mulM(M.toF(BUY), M.toF(PRICE));
  const SHAPE = [[0, 0], [1, 0], [1, 2], [0, 2]], MAPS = { yes: INVERSES[0][1], no: INVERSES[1][1] };

  const FIGS = {
    cells: () => {
      const [i, j] = s.cell, x = SYSTEM[i][j];
      const pick = (r, c, text) => `<button type="button" data-learn="cell:${r}${c}" aria-pressed="${r === i && c === j}">${text}</button>`;
      return `<div class="pair"><div class="eqs taps" dir="ltr">${SYSTEM.map((row, r) => `<p>${row.map((v, c) => (c === 2 ? `= ${pick(r, c, fmt(v))}` : pick(r, c, term(v, X[c], !c)))).join(' ')}</p>`).join('')}</div>
        <div class="taps">${matrix(SYSTEM, undefined, 2).replace(/<span class="[^"]*">([^<]*)<\/span>/g, (() => { let n = 0; return (_, t) => { const r = Math.floor(n / 3), c = n++ % 3; return pick(r, c, t); }; })())}</div></div>
        <p class="tell">${f(`a<sub>${i + 1}${j + 1}</sub> = ${fmt(x)}`)}: שורה ${i + 1}, עמודה ${j + 1}. ${j === 2 ? `זה האיבר החופשי במשוואה ${i + 1}.` : `זה המקדם של ${f(X[j])} במשוואה ${i + 1}.`}</p>`;
    },
    plane: () => {
      const A = s.ops.reduce(M.rowOp, SYSTEM), next = M.rref(A, 2).ops[0], big = op => M.rowOp(A, op).flat().some(x => Math.abs(x.n) > 20 || x.d > 9), last = s.ops[s.ops.length - 1];
      return `<div class="pair">${plane(line(A[0], 0) + line(A[1], 1) + dot(2, 1), 'שני קווים שנחתכים בנקודה (2,1)')}<div>${equations(A, true)}${matrix(A, undefined, 2)}</div></div>
        <p class="tell">${last ? `עשינו ${f(opText(last))}. ` : ''}${next ? `הפתרון נשאר ${f('x = 2, y = 1')}.` : `<b>המטריצה מדורגת: הקווים הם ${f('x = 2')} ו־${f('y = 1')}, והפתרון כתוב בה.</b>`}</p>
        <div class="ctl wrap">${PLANE_OPS.map((op, i) => button(`op:${i}`, f(opText(op)), { off: big(op) })).join('')}</div>
        <div class="ctl">${button('op:undo', last ? `ביטול: ${f(opText(undoOf(last)))}` : 'ביטול', { off: !last })}${button('op:next', 'צעד בדירוג', { off: !next, cls: 'main' })}</div>`;
    },
    reduce: () => {
      const [, A, n, end] = SAMPLES[s.sample];
      return tabs('sample', SAMPLES.map(x => x[0]), s.sample) + stepper(walk(A, n), s.step, n, 'step', end, true);
    },
    count: () => {
      const [, A, text] = COUNTS[s.count], F = M.toF(A);
      return `<div class="modes">${Object.entries(COUNTS).map(([k, [t]]) => button(`count:${k}`, t, { on: s.count === k, cls: '' })).join('')}</div>
        <div class="pair">${plane(line(F[0], 0) + line(F[1], 1) + (s.count === 'one' ? dot(2, 1) : ''), COUNTS[s.count][0])}<div>${equations(F, true)}<p class="small">אחרי דירוג:</p>${matrix(M.rref(A).R, undefined, 2)}</div></div><p class="tell">${text}</p>`;
    },
    param: () => `<label class="slide">${f('t')} <input type="range" min="-3" max="3" step="1" value="${s.t}" data-slide="t" aria-label="הערך של t"></label><div class="live">${LIVE.param()}</div>`,
    product: () => {
      const [i, j] = s.product, cells = PAY.map((r, a) => r.map((x, b) => `<button type="button" data-learn="product:${a}${b}" aria-pressed="${a === i && b === j}">${fmt(x)}</button>`).join('')).join('');
      return `<div class="trio" dir="ltr"><div><small dir="rtl">קניות</small>${matrix(BUY, a => (a === i ? 'to' : ''))}</div><b>·</b><div><small dir="rtl">מחירים</small>${matrix(PRICE, (a, b) => (b === j ? 'from' : ''))}</div><b>=</b><div class="taps"><small dir="rtl">לתשלום</small><div class="mx" style="grid-template-columns:repeat(2,auto)">${cells}</div></div></div>
        <p class="tell">${f(`${BUY[i][0]}·${PRICE[0][j]} + ${BUY[i][1]}·${PRICE[1][j]} = ${fmt(PAY[i][j])}`)}: מה שקונה ${i + 1} ישלם בחנות ${j + 1}.</p>`;
    },
    undo: () => {
      const A = MAPS[s.shape], go = ([x, y]) => (s.moved === 1 ? [A[0][0] * x + A[0][1] * y, A[1][0] * x + A[1][1] * y] : [x, y]), P = SHAPE.map(go);
      const flat = s.moved === 1 && s.shape === 'no', names = flat ? [['P, Q', P[1]], ['R', P[2]]] : [['P', P[1]], ['Q', P[3]], ['R', P[2]]];
      return `<div class="modes">${button('shape:yes', 'יש הופכית', { on: s.shape === 'yes', cls: '' })}${button('shape:no', 'אין הופכית', { on: s.shape === 'no', cls: '' })}</div>
        <div class="pair">${plane(`<path class="shape" d="M${P.map(p => `${px(p[0])} ${py(p[1])}`).join('L')}Z"/>${P.slice(1).map(p => dot(...p)).join('')}${names.map(([t, p]) => `<text class="tag" x="${px(p[0]) + 10}" y="${py(p[1]) + (flat ? 16 : -9)}">${t}</text>`).join('')}`, 'מלבן לפני ואחרי הכפל במטריצה')}
          <div><p class="small">${f('A =')}</p>${matrix(A)}</div></div>
        <p class="tell">${s.moved === 1 ? (s.shape === 'yes' ? `${f('A')} עיוותה את המלבן, אבל הנקודות עדיין נפרדות. אפשר לחזור.` : `המלבן נמחץ לקו. ${f('P')} ו־${f('Q')} נחתו על אותה נקודה, ואי אפשר לדעת מאיפה כל אחת באה. אין דרך חזרה.`)
          : s.moved === 2 ? `${f('A⁻¹')} החזירה כל נקודה למקום שלה.` : `לוחצים על ${f('A')} ורואים לאן היא מעבירה את המלבן.`}</p>
        <div class="ctl">${button('move:1', `לכפול ב־${f('A')}`, { off: s.moved === 1, cls: 'main' })}${button('move:2', `לכפול ב־${f('A⁻¹')}`, { off: s.moved !== 1 || s.shape === 'no' })}</div>`;
    },
    augment: () => {
      const [, A, end] = INVERSES[s.asample];
      return tabs('asample', INVERSES.map(x => x[0]), s.asample) + stepper(walk(M.augment(A), 2), s.astep, 2, 'astep', end);
    },
  };
  // The part of a figure that follows a slider while it is dragged.
  const LIVE = {
    param: () => {
      const t = s.t, v = [1 - 2 * t, t, 2], n = x => fmt(M.F(x)), col = list => `<div class="mx vec">${list.map(x => `<span>${x}</span>`).join('')}</div>`, par = x => (x < 0 ? `(${n(x)})` : n(x));
      return `<div class="space">${col(X.slice(0, 3))}<span>=</span>${col(['1', '0', '2'])}<span>+ ${par(t)} ·</span>${col(['−2', '1', '0'])}<span>=</span>${col(v.map(n))}</div>
        <p class="tell">מציבים במשוואות: ${f(`${par(v[0])} + 2·${par(v[1])} + ${par(v[2])} = ${n(v[0] + 2 * v[1] + v[2])}`)} וגם ${f(`2·${par(v[0])} + 4·${par(v[1])} + 3·${par(v[2])} = ${n(2 * v[0] + 4 * v[1] + 3 * v[2])}`)}. מתקיים לכל ${f('t')}.</p>`;
    },
  };
  const figure = (id, caption) => `<figure class="fig" data-fig="${id}"><div>${FIGS[id]()}</div>${caption ? `<figcaption>${caption}</figcaption>` : ''}</figure>`;

  /* ---------- The lessons ---------- */
  // quiz: [question, [[option, right, explanation]]], shown in a different order in each lesson. drill: what to practise afterwards.
  const LESSONS = [
    {
      title: 'מה זו מטריצה', short: 'טבלה של מספרים, ומה היא מייצגת',
      body: () => `<p><b>מטריצה היא טבלה מלבנית של מספרים, מסודרים בשורות ובעמודות.</b> מטריצה עם ${f('m')} שורות ו־${f('n')} עמודות היא בגודל ${f('m×n')}. האיבר בשורה ${f('i')} ובעמודה ${f('j')} נקרא ${f('a<sub>ij</sub>')}: קודם השורה, אחר כך העמודה.</p>
        <h3>ממשוואות למטריצה, ובחזרה</h3><p>לוחצים על מספר בצד אחד ורואים איפה הוא נמצא בצד השני.</p>${figure('cells')}
        <h3>למה זה עובד</h3><p>בכל המשוואות יש אותם נעלמים, באותו סדר, ואחריהם סימן שוויון. לכן מספיק לשמור את המספרים: <b>שורה לכל משוואה, עמודה לכל נעלם</b>, ועמודה אחרונה למה שאחרי השוויון. הקו במטריצה עומד במקום סימן השוויון.</p>
        <ul class="dots"><li>נעלם בלי מספר לידו: המקדם הוא 1, או ${f('−1')} אם יש לפניו מינוס.</li><li>נעלם שלא מופיע במשוואה: המקדם הוא 0. אסור לדלג עליו, כי אז העמודות זזות.</li></ul>
        <h3>בשביל מה צריך את זה</h3><p>מטריצה מאפשרת לפתור הרבה משוואות יחד, בשיטה קבועה שגם מחשב יכול לבצע. משתמשים בה גם בתמונות, שהן טבלאות של צבעים, ובגרפיקה, שבה סיבוב או הגדלה הם כפל במטריצה.</p>`,
      quiz: [`איזו שורה מתאימה ל־${f('3x − z = 4')}, כשהנעלמים הם ${f('x, y, z')}?`, [[f('( 3  0  −1 | 4 )'), true, `נכון. ${f('y')} לא מופיע, ולכן המקדם שלו 0.`], [f('( 3  −1  0 | 4 )'), false, `כאן ${f('−1')} נמצא בעמודה של ${f('y')}, אבל הוא המקדם של ${f('z')}.`], [f('( 3  −1 | 4 )'), false, `חסרה עמודה ל־${f('y')}. גם לנעלם שלא מופיע יש מקום, עם 0.`]]],
    },
    {
      title: 'למה מותר לדרג', short: 'שלוש פעולות שלא משנות את הפתרון',
      body: () => `<p><b>פעולת שורה משנה את המטריצה, אבל לא את הפתרונות של המערכת.</b> יש שלוש כאלה:</p>
        <ul class="dots"><li>החלפה בין שתי שורות: ${f('R1 ↔ R2')}</li><li>כפל שורה במספר שאינו 0: ${f('R2 → 2R2')}</li><li>הוספת כפולה של שורה אחרת: ${f('R1 → R1 + 3R2')}</li></ul>
        <h3>לראות את זה</h3><p>כל משוואה היא קו, והפתרון הוא הנקודה שבה הקווים נחתכים. בוחרים פעולה ומסתכלים על הנקודה.</p>${figure('plane', 'הקווים מסתובבים סביב נקודת החיתוך, והיא לא זזה.')}
        <h3>למה זה נכון</h3><p>אם נקודה מקיימת את שתי המשוואות, היא מקיימת גם את הסכום שלהן, כי מוסיפים לשני הצדדים אותו דבר. לכן הקו החדש חייב לעבור באותה נקודה.</p>
        <p>ולמה לא נוספים פתרונות חדשים? כי <b>לכל פעולה יש פעולה שמבטלת אותה</b>. את ${f('R1 → R1 + 3R2')} מבטלת ${f('R1 → R1 − 3R2')}, ואת הכפל ב־2 מבטל כפל ב־${f('1/2')}. אפשר תמיד לחזור, אז שום דבר לא נוסף ולא הלך לאיבוד.</p>
        <h3>אז למה לדרג?</h3><p>כל המערכות שבדרך שקולות זו לזו. ממשיכים עד שמגיעים למערכת שקל לקרוא ממנה את הפתרון, כמו ${f('x = 2')} ו־${f('y = 1')}.</p>`,
      quiz: ['למה אסור לכפול שורה ב־0?', [['כי אי אפשר לבטל את זה', true, 'נכון. המשוואה נמחקת, ויכולים להתווסף פתרונות שלא היו.'], ['כי מתקבלים מספרים קטנים מדי', false, 'הגודל לא משנה. הבעיה היא שהמשוואה נמחקת ואין דרך חזרה.'], ['מותר, זה לא משנה כלום', false, `מתקבלת ${f('0 = 0')}, והמידע שהיה במשוואה אבד.`]]],
    },
    {
      title: 'איך מדרגים', short: 'שיטה קבועה, צעד אחר צעד', drill: 'reduce',
      body: () => `<p><b>לדרג זה להביא את המטריצה לצורה הקנונית בעזרת פעולות שורה.</b> בצורה הקנונית:</p>
        <ul class="dots"><li>האיבר הראשון שאינו 0 בכל שורה הוא 1. קוראים לו <b>איבר מוביל</b>.</li><li>מעל ומתחת לאיבר מוביל יש רק אפסים.</li><li>כל איבר מוביל נמצא ימינה מזה שמעליו.</li><li>שורות של אפסים נמצאות למטה.</li></ul>
        <h3>צעד אחר צעד</h3>${figure('reduce', 'שורה עם מסגרת: השתנתה. שורה עם רקע צבוע: ממנה הוסיפו.')}
        <h3>השיטה</h3><ol class="nums"><li>מתחילים בעמודה השמאלית.</li><li>בוחרים שורה שיש בה מספר שאינו 0 בעמודה הזאת, ומחליפים כדי שתהיה למעלה. עדיף 1 או ${f('−1')}, כי אז אין שברים.</li><li>כופלים אותה כדי שהאיבר המוביל יהיה 1.</li><li>מאפסים את כל השאר בעמודה, מעל ומתחת.</li><li>עוברים לעמודה הבאה ולשורה הבאה, וחוזרים על זה.</li></ol>
        <h3>בכמה כופלים?</h3><p>האיבר המוביל הוא 1. כדי לאפס מספר ${f('k')} באותה עמודה מחסירים ${f('k')} פעמים את השורה של האיבר המוביל, כי ${f('k − k·1 = 0')}. את הפעולה עושים על <b>כל השורה</b>, כולל הצד שאחרי הקו.</p>
        <p>האפסים שכבר השגנו לא נהרסים: בשורה שמוסיפים ממנה יש 0 בכל העמודות שכבר סיימנו.</p>`,
      quiz: [`מה הצעד הבא?<div class="pair">${matrix([[1, 3, 5], [4, 2, 6]], undefined, 2)}</div>`, [[f('R2 → R2 − 4R1'), true, `נכון. ${f('4 − 4·1 = 0')}, והעמודה הראשונה גמורה.`], [f('R2 → (1/4)R2'), false, 'מותר, אבל זה מוסיף שברים ועדיין לא מאפס את העמודה.'], [f('R1 → R1 − 3R2'), false, `זה הורס את ה־1 שכבר יש למעלה: ${f('1 − 3·4 = −11')}.`]]],
    },
    {
      title: 'כמה פתרונות יש', short: 'אחד, אינסוף או אף אחד, ואיך כותבים אותם', drill: 'homogeneous',
      body: () => `<p><b>למערכת משוואות לינאריות יש פתרון אחד, אינסוף פתרונות, או אף פתרון.</b> אין אפשרות אחרת.</p>${figure('count')}
        <h3>איך סופרים</h3><ol class="nums"><li>מדרגים.</li><li>אם יש שורה שבה כל המקדמים 0 והמספר אחרי הקו אינו 0, <b>אין פתרון</b>.</li><li>אחרת סופרים: <b>פרמטרים = נעלמים פחות איברים מובילים</b>. אם יצא 0 יש פתרון אחד. אם יצא יותר, יש אינסוף.</li></ol>
        <p>למה לא יכולים להיות בדיוק שני פתרונות? כי אם שתי נקודות הן פתרון, גם כל הישר שעובר דרכן הוא פתרון.</p>
        <h3>איך כותבים אינסוף פתרונות</h3><p>המטריצה המדורגת הזאת אומרת ${f('x + 2y = 1')} ו־${f('z = 2')}:</p><div class="pair">${matrix([[1, 2, 0, 1], [0, 0, 1, 2]], undefined, 3)}</div>
        <p>ל־${f('y')} אין איבר מוביל, ולכן הוא חופשי. קוראים לו ${f('t')}, ואז ${f('x = 1 − 2t')}. מזיזים את ${f('t')}, וכל ערך נותן פתרון אחר:</p>${figure('param')}
        <p>הווקטור הראשון הוא <b>פתרון פרטי</b>, כלומר מה שמקבלים כש־${f('t = 0')}. השני אומר לאיזה כיוון אפשר לזוז בלי לצאת מהפתרונות.</p>
        <h3>מערכת הומוגנית</h3><p>כשכל המספרים אחרי הקו הם 0, ${f('x = 0')} תמיד פתרון. לכן תמיד יש לפחות אחד, ואין צורך בפתרון פרטי: כותבים רק את הכיוונים, למשל ${f('x = t·v')}.</p>`,
      quiz: ['במטריצה מדורגת יש 4 נעלמים, 2 איברים מובילים, ואין שורה של סתירה. כמה פרמטרים בפתרון?', [['2', true, `נכון. ${f('4 − 2 = 2')}, ולכן יש אינסוף פתרונות עם ${f('t')} ו־${f('s')}.`], ['4', false, 'רק נעלמים בלי איבר מוביל הם חופשיים. לשניים מהם יש איבר מוביל.'], ['0', false, '0 פרמטרים זה רק כשלכל נעלם יש איבר מוביל.']]],
    },
    {
      title: 'כפל מטריצות', short: 'שורה כפול עמודה, ולמה דווקא ככה', drill: 'multiply',
      body: () => `<p><b>האיבר בשורה ${f('i')} ובעמודה ${f('j')} של ${f('AB')} הוא שורה ${f('i')} של ${f('A')} כפול עמודה ${f('j')} של ${f('B')}</b>: כופלים איבר באיבר, ומחברים.</p>
        <h3>רשימת קניות ומחירון</h3><p>בכל שורה משמאל כתוב כמה תפוחים וכמה לחמים קונה אחד רוצה. בכל עמודה במחירון כתוב כמה הם עולים בחנות אחת. לוחצים על תוצאה ורואים מאיפה היא באה.</p>${figure('product')}
        <h3>למה דווקא ככה</h3><p>כדי לדעת כמה קונה ישלם, כופלים כל כמות במחיר שלה ומחברים. זו בדיוק שורה כפול עמודה. אותו חישוב מופיע גם במשוואות: בצד שמאל של ${f('2x + y = 5')} כופלים את השורה ${f('(2 1)')} בעמודה של הנעלמים. לכן כל מערכת אפשר לכתוב בקיצור ${f('Ax = b')}.</p>
        <h3>מה נובע מזה</h3><ul class="dots"><li><b>גדלים:</b> אפשר לכפול רק אם מספר העמודות של ${f('A')} שווה למספר השורות של ${f('B')}, כי לכל מוצר ברשימה צריך מחיר. ${f('(m×k)·(k×n)')} נותן ${f('m×n')}.</li><li><b>הסדר משנה:</b> בדרך כלל ${f('AB ≠ BA')}. באותן שתי מטריצות, בסדר הפוך, מתקבל:</li></ul>
        <div class="trio" dir="ltr">${matrix(PRICE)}<b>·</b>${matrix(BUY)}<b>=</b>${matrix(M.mulM(M.toF(PRICE), M.toF(BUY)))}</div>
        <ul class="dots"><li><b>מטריצת היחידה ${f('I')}</b>, עם 1 באלכסון ו־0 בשאר, לא משנה כלום: ${f('AI = IA = A')}.</li></ul>`,
      quiz: [`${f('A')} בגודל ${f('2×3')} ו־${f('B')} בגודל ${f('3×4')}. מה הגודל של ${f('AB')}?`, [[f('2×4'), true, 'נכון. ה־3 משותף ונעלם, ונשארות השורות של הראשונה והעמודות של השנייה.'], [f('3×3'), false, `ה־3 הוא המידה המשותפת, והיא לא נשארת. התוצאה היא ${f('2×4')}.`], ['אי אפשר לכפול', false, `אפשר: ל־${f('A')} יש 3 עמודות ול־${f('B')} יש 3 שורות.`]]],
    },
    {
      title: 'מטריצה הופכית', short: 'לבטל את מה שהמטריצה עשתה', drill: 'invert',
      body: () => `<p><b>ההופכית של ${f('A')} היא המטריצה שמבטלת אותה: ${f('A·A⁻¹ = A⁻¹·A = I')}.</b> רק למטריצה ריבועית יכולה להיות הופכית, וגם לא לכל אחת.</p>
        <h3>הלוך ושוב</h3><p>כפל במטריצה מעביר כל נקודה למקום אחר. ההופכית מחזירה אותה.</p>${figure('undo')}
        <h3>איך מוצאים אותה</h3><p>כותבים את ${f('A')} ולידה את ${f('I')}, ומדרגים עד שמשמאל מתקבלת ${f('I')}:</p>${figure('augment')}
        <h3>למה זה עובד</h3><p>כל פעולת שורה היא כפל משמאל במטריצה כלשהי. אם כל הפעולות יחד הפכו את ${f('A')} ל־${f('I')}, הן יחד ${f('A⁻¹')}. את אותן פעולות עשינו גם על ${f('I')} שמימין, ולכן שם מתקבל ${f('A⁻¹·I = A⁻¹')}.</p>
        <h3>בדיקה מהירה ל־${f('2×2')}</h3><p>מחשבים את הדטרמיננטה, ${f('ad − bc')}: פי כמה המטריצה משנה שטחים, עד כדי סימן. אם יצא 0, הכול נמחץ לקו ואין הופכית. בדוגמאות למעלה: ${f('2·1 − 1·1 = 1')}, ו־${f('2·1 − 1·2 = 0')}.</p>
        <h3>בשביל מה</h3><p>אם יש הופכית, הפתרון של ${f('Ax = b')} הוא ${f('x = A⁻¹b')}. זה נוח כשפותרים הרבה מערכות עם אותה ${f('A')}.</p>`,
      quiz: [`דירגתם את ${f('(A|I)')}, ובצד שמאל התקבלה שורה של אפסים. מה זה אומר?`, [[`ל־${f('A')} אין הופכית`, true, `נכון. עם שורת אפסים אי אפשר להגיע ל־${f('I')}.`], ['ההופכית היא מה שמימין', false, `זה נכון רק כשמשמאל מתקבלת ${f('I')}.`], ['יש אינסוף הופכיות', false, 'למטריצה יש הופכית אחת לכל היותר.']]],
    },
  ];

  const ORDER = [1, 2, 0, 2, 1, 2]; // which option comes first
  const quizBox = i => {
    const [question, options] = LESSONS[i].quiz, picked = s.answer === null ? null : options[s.answer];
    return `<section class="quiz" data-fig="quiz"><h3>שאלה לסיום</h3><div>${question}</div><div class="answers">${options.map((_, n) => {
      const k = (n + ORDER[i]) % options.length, [t, right] = options[k];
      return `<button type="button" class="${k === s.answer ? (right ? 'ok' : 'bad') : ''}" data-learn="quiz:${k}">${t}</button>`;
    }).join('')}</div><p class="tell" role="status">${picked ? picked[2] : ''}</p></section>`;
  };
  let open = 0;

  // Changes the state and returns the id of the figure to redraw.
  const press = code => {
    const [key, arg] = code.split(':'), n = +arg;
    if (key === 'cell') { s.cell = [+arg[0], +arg[1]]; return 'cells'; }
    if (key === 'product') { s.product = [+arg[0], +arg[1]]; return 'product'; }
    if (key === 'op') {
      if (arg === 'undo') s.ops = s.ops.slice(0, -1);
      else s.ops = [...s.ops, arg === 'next' ? M.rref(s.ops.reduce(M.rowOp, SYSTEM), 2).ops[0] : PLANE_OPS[n]];
      return 'plane';
    }
    if (key === 'sample') { s.sample = n; s.step = 0; return 'reduce'; }
    if (key === 'step') { s.step += n; return 'reduce'; }
    if (key === 'asample') { s.asample = n; s.astep = 0; return 'augment'; }
    if (key === 'astep') { s.astep += n; return 'augment'; }
    if (key === 'count') { s.count = arg; return 'count'; }
    if (key === 'shape') { s.shape = arg; s.moved = 0; return 'undo'; }
    if (key === 'move') { s.moved = n; return 'undo'; }
    if (key === 'quiz') { s.answer = n; return 'quiz'; }
    return null;
  };
  const slide = (key, value) => { s[key] = +value; return LIVE.param(); };
  const redraw = id => (id === 'quiz' ? quizBox(open) : FIGS[id]());

  const menu = () => LESSONS.map(({ title, short }, i) => `<button type="button" data-lesson="${i}"><b>${i + 1}. ${title}</b><span>${short}</span></button>`).join('');
  const lesson = i => {
    open = i; s = fresh();
    const { title, body } = LESSONS[i];
    return `<h2>${title}</h2><div class="text">${body()}</div>${quizBox(i)}`;
  };
  return { LESSONS, FIGS, menu, lesson, press, slide, redraw };
};

// Points, streaks, streak rewards and the shop. No page code here.
globalThis.MatrixRewards = (() => {
  // Seconds, by the way of solving chosen for the daily round. A round this long earns nothing.
  const LIMITS = { computer: 1200, manual: 1800, paper: 1500 };
  const points = (seconds, correct, streak, mode = 'computer') => Math.max(0, LIMITS[mode] - seconds) * correct * streak;

  // Training and battles pay per solved matrix, by its own time, without the streak: the seconds left
  // out of limit, divided. That is less than one daily answer gives, at any level.
  const LEVELS = [
    { id: 'easy', name: 'קל', limit: 1200, divide: 20 },
    { id: 'medium', name: 'בינוני', limit: 1200, divide: 8 },
    { id: 'hard', name: 'קשה', limit: 1200, divide: 4 },
    { id: 'extreme', name: 'Extreme', limit: 3600, divide: 4 },
  ];
  const level = id => LEVELS.find(x => x.id === id);
  const drillPoints = (seconds, id) => Math.floor(Math.max(0, level(id).limit - seconds) / level(id).divide);

  // A matrix that a player built pays by the work in it, so an empty one is not worth much.
  const buildLevel = effort => (effort >= 14 ? 'hard' : effort >= 7 ? 'medium' : 'easy');

  // days: a streak prize. wins: free from this many battles won. box: the rarity of an item that
  // comes only from the boxes of the event (js/event.js), and gift: one that its deeds give. Everything else has a price.
  // kind: 'use' items are counted and used up, the others are bought once and one of each kind is
  // in use: 'skin', 'marks', and what the avatar wears (drawn in js/avatar.js).
  const ITEMS = [
    { id: 'hints', kind: 'use', price: 400, name: 'רמז', text: 'מציע את פעולת השורה הבאה, או ממלא תשובה אחת.' },
    { id: 'freezes', kind: 'use', price: 1500, max: 3, name: 'הקפאת רצף', text: 'שומרת על הרצף אם פספסתם יום. מופעלת לבד.' },
    { id: 'notebook', kind: 'skin', price: 0, name: 'מחברת' },
    { id: 'sunset', kind: 'skin', price: 1500, name: 'שקיעה' },
    { id: 'chalk', kind: 'skin', price: 3000, name: 'לוח גיר' },
    { id: 'blueprint', kind: 'skin', price: 5000, name: 'שרטוט' },
    { id: 'terminal', kind: 'skin', price: 8000, name: 'טרמינל' },
    { id: 'gold', kind: 'skin', days: 10, name: 'זהב' },
    { id: 'squares', kind: 'marks', price: 0, name: 'ריבועים', marks: ['🟩', '🟨', '🟥'] },
    { id: 'hearts', kind: 'marks', price: 800, name: 'לבבות', marks: ['💚', '💛', '💔'] },
    { id: 'fruit', kind: 'marks', price: 1800, name: 'פירות', marks: ['🍏', '🍋', '🍎'] },
    { id: 'weather', kind: 'marks', price: 3000, name: 'מזג אוויר', marks: ['🌞', '⛅', '🌧'] },
    { id: 'crowns', kind: 'marks', days: 30, name: 'כתרים', marks: ['👑', '🥈', '🥉'] },
    { id: 'blue', kind: 'color', price: 0, name: 'כחול' },
    { id: 'green', kind: 'color', price: 300, name: 'ירוק' },
    { id: 'pink', kind: 'color', price: 300, name: 'ורוד' },
    { id: 'orange', kind: 'color', price: 300, name: 'כתום' },
    { id: 'purple', kind: 'color', price: 600, name: 'סגול' },
    { id: 'red', kind: 'color', price: 600, name: 'אדום' },
    { id: 'white', kind: 'color', price: 1000, name: 'לבן' },
    { id: 'night', kind: 'color', price: 2000, name: 'לילה' },
    { id: 'goldie', kind: 'color', price: 8000, name: 'זהב' },
    { id: 'rainbow', kind: 'color', price: 12000, name: 'קשת' },
    { id: 'no-hat', kind: 'hat', price: 0, name: 'בלי כובע' },
    { id: 'flower', kind: 'hat', price: 400, name: 'פרח' },
    { id: 'cap', kind: 'hat', price: 600, name: 'כובע מצחייה' },
    { id: 'beanie', kind: 'hat', price: 1000, name: 'כובע צמר' },
    { id: 'party', kind: 'hat', price: 1500, name: 'כובע מסיבה' },
    { id: 'headphones', kind: 'hat', price: 2000, name: 'אוזניות' },
    { id: 'graduate', kind: 'hat', price: 3000, name: 'כובע סיום תואר' },
    { id: 'tophat', kind: 'hat', price: 4500, name: 'צילינדר' },
    { id: 'wizard', kind: 'hat', price: 7000, name: 'כובע קוסם' },
    { id: 'crown', kind: 'hat', price: 15000, name: 'כתר' },
    { id: 'no-face', kind: 'face', price: 0, name: 'בלי כלום' },
    { id: 'glasses', kind: 'face', price: 500, name: 'משקפיים' },
    { id: 'moustache', kind: 'face', price: 700, name: 'שפם' },
    { id: 'shades', kind: 'face', price: 1200, name: 'משקפי שמש' },
    { id: 'eyepatch', kind: 'face', price: 1700, name: 'רטיית פיראט' },
    { id: 'hearts-glasses', kind: 'face', price: 2400, name: 'משקפי לבבות' },
    { id: 'no-clothes', kind: 'clothes', price: 0, name: 'בלי בגד' },
    { id: 'stripes', kind: 'clothes', price: 500, name: 'חולצת פסים' },
    { id: 'scarf', kind: 'clothes', price: 800, name: 'צעיף' },
    { id: 'hoodie', kind: 'clothes', price: 1500, name: 'קפוצ׳ון' },
    { id: 'overalls', kind: 'clothes', price: 2200, name: 'אוברול' },
    { id: 'suit', kind: 'clothes', price: 3500, name: 'חליפה' },
    { id: 'cape', kind: 'clothes', price: 6000, name: 'גלימה' },
    { id: 'space', kind: 'clothes', price: 9000, name: 'חליפת חלל' },
    { id: 'no-hold', kind: 'hold', price: 0, name: 'ידיים ריקות' },
    { id: 'pencil', kind: 'hold', price: 400, name: 'עיפרון' },
    { id: 'balloon', kind: 'hold', price: 700, name: 'בלון' },
    { id: 'icecream', kind: 'hold', price: 1000, name: 'גלידה' },
    { id: 'calculator', kind: 'hold', price: 1400, name: 'מחשבון' },
    { id: 'wand', kind: 'hold', price: 4000, name: 'שרביט' },
    { id: 'trophy', kind: 'hold', price: 8000, name: 'גביע' },
    { id: 'wood-sword', kind: 'hold', wins: 1, name: 'חרב עץ' },
    { id: 'laurel', kind: 'hat', wins: 3, name: 'זר ניצחון' },
    { id: 'bronze-crown', kind: 'hat', wins: 5, name: 'כתר ארד' },
    { id: 'sword', kind: 'hold', wins: 10, name: 'חרב ברזל' },
    { id: 'shield', kind: 'hold', wins: 15, name: 'מגן' },
    { id: 'silver-crown', kind: 'hat', wins: 20, name: 'כתר כסף' },
    { id: 'helmet', kind: 'hat', wins: 30, name: 'קסדת אביר' },
    { id: 'armor', kind: 'clothes', wins: 40, name: 'שריון' },
    { id: 'fire-sword', kind: 'hold', wins: 50, name: 'חרב אש' },
    { id: 'diamond-crown', kind: 'hat', wins: 75, name: 'כתר יהלומים' },
    { id: 'legend-sword', kind: 'hold', wins: 100, name: 'חרב האגדה' },
    { id: 'mystique', kind: 'color', box: 'rare', name: 'כחול של מיסטיק' },
    { id: 'colossus', kind: 'color', box: 'rare', name: 'אפור מתכתי של קולוסוס' },
    { id: 'torch', kind: 'color', box: 'rare', name: 'הלפיד האנושי' },
    { id: 'cosmic', kind: 'color', box: 'rare', name: 'סגול קוסמי' },
    { id: 'rocky', kind: 'color', box: 'epic', name: 'סלעי כמו הדבר' },
    { id: 'shards', kind: 'color', box: 'epic', name: 'צלליות שבר' },
    { id: 'plasma', kind: 'color', box: 'epic', name: 'פלזמה כחולה' },
    { id: 'hulk', kind: 'color', box: 'legendary', name: 'הענק הירוק' },
    { id: 'symbiote', kind: 'color', box: 'legendary', name: 'כרום סימביוטי חי' },
    { id: 'odyssey', kind: 'color', box: 'legendary', name: 'זהב אודיסאה' },
    { id: 'eye-mask', kind: 'hat', box: 'rare', name: 'מסכת עיניים של דיירדוויל' },
    { id: 'arrow-cap', kind: 'hat', box: 'rare', name: 'כובע טקטי של הוקאיי' },
    { id: 'scout-hood', kind: 'hat', box: 'rare', name: 'ברדס סייר' },
    { id: 'cap-helm', kind: 'hat', box: 'epic', name: 'קסדה של קפטן אמריקה' },
    { id: 'ant-helm', kind: 'hat', box: 'epic', name: 'קסדה של אנטמן' },
    { id: 'doom-hood', kind: 'hat', box: 'epic', name: 'ברדס של דום' },
    { id: 'spider-bot', kind: 'hat', box: 'epic', name: 'ספיידר־בוט' },
    { id: 'thor-helm', kind: 'hat', box: 'legendary', name: 'קסדה של ת׳ור' },
    { id: 'loki-helm', kind: 'hat', box: 'legendary', name: 'קסדה של לוקי' },
    { id: 'magneto', kind: 'hat', box: 'legendary', name: 'קסדה של מגנטו' },
    { id: 'rift-crown', kind: 'hat', box: 'legendary', name: 'כתר שבר הממדים' },
    { id: 'visor', kind: 'face', box: 'rare', name: 'ויזור של סייקלופס' },
    { id: 'war-mask', kind: 'face', box: 'rare', name: 'חצי מסכה של וינטר סולג׳ר' },
    { id: 'scars', kind: 'face', box: 'rare', name: 'צלקות קרב' },
    { id: 'doom-mask', kind: 'face', box: 'epic', name: 'מסכה של דום' },
    { id: 'rock-face', kind: 'face', box: 'epic', name: 'פנים של הדבר' },
    { id: 'nano-mask', kind: 'face', box: 'epic', name: 'מסכת ננו־טק' },
    { id: 'venom-face', kind: 'face', box: 'legendary', name: 'פרצוף סימביוט' },
    { id: 'inf-mask', kind: 'face', box: 'legendary', name: 'מסכת אינסוף' },
    { id: 'ruler-face', kind: 'face', box: 'legendary', name: 'פרצוף שלטון אודיסאה' },
    { id: 'agent', kind: 'clothes', box: 'rare', name: 'חליפת אימונים של SHIELD' },
    { id: 'orbit-suit', kind: 'clothes', box: 'rare', name: 'חליפת חלל בסיסית' },
    { id: 'wanderer', kind: 'clothes', box: 'rare', name: 'גלימת מטייל מהמולטיוורס' },
    { id: 'cap-suit', kind: 'clothes', box: 'epic', name: 'חליפת קפטן אמריקה' },
    { id: 'iron-suit', kind: 'clothes', box: 'epic', name: 'חליפת איירון מן Mk.42' },
    { id: 'spider-suit', kind: 'clothes', box: 'epic', name: 'חליפת ספיידרמן' },
    { id: 'doom-cape', kind: 'clothes', box: 'epic', name: 'גלימת דום ירוקה' },
    { id: 'odin-armor', kind: 'clothes', box: 'legendary', name: 'השריון המלא של ת׳ור' },
    { id: 'gold-doom', kind: 'clothes', box: 'legendary', name: 'חליפת דום מוזהבת' },
    { id: 'venom-suit', kind: 'clothes', box: 'legendary', name: 'חליפת סימביוט' },
    { id: 'king-cape', kind: 'clothes', box: 'legendary', name: 'הגלימה של טל קינן' },
    { id: 'whip', kind: 'hold', box: 'rare', name: 'שוט אנרגיה של האלמנה השחורה' },
    { id: 'bow', kind: 'hold', box: 'rare', name: 'קשת מתקפלת' },
    { id: 'wood-shield', kind: 'hold', box: 'rare', name: 'מגן עץ מאולתר' },
    { id: 'cap-shield', kind: 'hold', box: 'epic', name: 'מגן של קפטן אמריקה' },
    { id: 'rings', kind: 'hold', box: 'epic', name: 'הטבעות של שאנג־צ׳י' },
    { id: 'claws', kind: 'hold', box: 'epic', name: 'טפרים של וולברין' },
    { id: 'spear', kind: 'hold', box: 'epic', name: 'חנית אסגארדית' },
    { id: 'mjolnir', kind: 'hold', box: 'legendary', name: 'מיולניר, הפטיש של ת׳ור' },
    { id: 'stormaxe', kind: 'hold', box: 'legendary', name: 'סטורמברייקר, הגרזן של ת׳ור' },
    { id: 'gauntlet', kind: 'hold', box: 'legendary', name: 'כפפת אינסוף' },
    { id: 'wings', kind: 'hold', box: 'legendary', name: 'הכנפיים של פלקון' },
    { id: 'st-space', kind: 'hold', gift: true, name: 'אבן החלל' },
    { id: 'st-mind', kind: 'hold', gift: true, name: 'אבן התודעה' },
    { id: 'st-real', kind: 'hold', gift: true, name: 'אבן המציאות' },
    { id: 'st-power', kind: 'hold', gift: true, name: 'אבן הכוח' },
    { id: 'st-time', kind: 'hold', gift: true, name: 'אבן הזמן' },
    { id: 'st-soul', kind: 'hold', gift: true, name: 'אבן הנשמה' },
    { id: 'gauntlet6', kind: 'hold', gift: true, name: 'כפפת האינסוף המלאה' },
    { id: 'piece', kind: 'hold', gift: true, name: 'חתיכה זוהרת של טל קינן' },
    { id: 'dark-piece', kind: 'hold', gift: true, name: 'חתיכה אפלה של טל קינן' },
    { id: 'doom-flag', kind: 'hold', gift: true, name: 'דגלון של דום' },
  ];
  const item = id => ITEMS.find(x => x.id === id);
  const RARITY = { rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };

  // Given when the streak reaches exactly this many days.
  const REWARDS = [
    { days: 3, hints: 2 },
    { days: 7, freezes: 1 },
    { days: 10, points: 10000, item: 'gold' },
    { days: 20, points: 25000 },
    { days: 30, points: 50000, item: 'crowns' },
    { days: 50, points: 100000, freezes: 2 },
    { days: 100, points: 300000 },
  ];

  // doom, copies, bought, opened: Doom points, how many of each item from boxes, how many boxes were
  // bought, and the names of those already opened.
  const EMPTY = { doom: 0, copies: {}, bought: 0, opened: [], v: 2, last: 0, played: 0, streak: 0, longest: 0, best: null, points: 0, hints: 0, freezes: 0, owned: [], skin: 'notebook', marks: 'squares', color: 'blue', hat: 'no-hat', face: 'no-face', clothes: 'no-clothes', hold: 'no-hold', mode: 'computer', drill: { kind: 'reduce', level: 'easy' }, fights: 0, wins: 0, fight: { mode: 'computer', level: 'medium', kind: 'solve', size: '4' } };

  // The first version had other puzzles and no points, so a round already played today may be played again.
  const upgrade = (saved, today) => {
    const s = { ...EMPTY, owned: [], copies: {}, opened: [], ...saved };
    if (saved && !saved.v && s.last === today) { s.last--; s.streak = Math.max(0, s.streak - 1); s.played--; }
    s.v = 2;
    return s;
  };

  // These usernames are brought up to a million points, once, so they can be spent like any others.
  // gifted is the number of the last gift received. The first two were smaller.
  const ADMINS = ['admin1', 'admin2'];
  const gift = (s, name) => {
    return !ADMINS.includes(name.toLowerCase()) || Number(s.gifted || 0) >= 3 ? s : { ...s, points: Math.max(s.points, 1e6), gifted: 3 };
  };

  // The streak as it stands today: a missed day is forgiven while there is a freeze for it.
  const alive = (s, today) => (today - s.last - 1 <= s.freezes ? s.streak : 0);

  // Closes a daily round. Returns the new stats and what was earned, or null if this day was already counted.
  const settle = (old, { day, seconds, ms, correct, total, mode = 'computer' }) => {
    if (old.last >= day) return null;
    const s = { ...old, owned: [...old.owned] };
    const missed = s.last ? day - s.last - 1 : 0, kept = s.streak > 0 && missed <= s.freezes;
    const frozen = correct && kept ? missed : 0;
    s.freezes -= frozen;
    s.streak = !correct ? 0 : kept ? s.streak + 1 : 1;
    s.longest = Math.max(s.longest, s.streak);
    s.played++; s.last = day;
    if (correct === total) s.best = s.best === null ? ms : Math.min(s.best, ms);
    const earned = points(seconds, correct, s.streak, mode);
    const reward = REWARDS.find(x => x.days === s.streak) || null;
    s.points += earned + (reward && reward.points || 0);
    if (reward) {
      s.hints += reward.hints || 0;
      s.freezes += reward.freezes || 0;
      if (reward.item && !s.owned.includes(reward.item)) s.owned.push(reward.item);
    }
    return { stats: s, award: { earned, limit: LIMITS[mode], seconds, correct, streak: s.streak, frozen, reward: reward && reward.days } };
  };

  // Two devices changed the same account while apart. base is what both began from, mine and
  // theirs are what each has now. Purchases and points of both are kept.
  const further = (a, b) => (b.last - a.last || b.played - a.played || b.points - a.points) > 0 ? b : a;
  const ROUND = ['last', 'played', 'streak', 'longest', 'best'], COUNTS = ['points', 'hints', 'freezes', 'fights', 'wins', 'doom', 'bought'];
  const merge = (base, mine, theirs) => {
    const both = k => mine[k] !== base[k] && theirs[k] !== base[k];
    // The same round, or the same gift, on both would count twice.
    if (!base || both('last') || both('gifted')) return further(mine, theirs);
    const s = { ...theirs }, round = further(mine, theirs);
    for (const k of Object.keys(mine)) if (JSON.stringify(mine[k]) !== JSON.stringify(base[k])) s[k] = mine[k];
    for (const k of ROUND) s[k] = round[k];
    for (const k of COUNTS) s[k] = Math.max(0, theirs[k] + mine[k] - base[k]);
    s.owned = [...new Set([...theirs.owned, ...mine.owned])];
    // A box that was opened on both gave the same things twice.
    const seen = base.opened || [], fresh = x => x.opened.filter(b => !seen.includes(b)), twice = fresh(mine).some(b => theirs.opened.includes(b)), more = fresh(mine).length > fresh(theirs).length ? mine : theirs;
    s.opened = [...new Set([...theirs.opened, ...mine.opened])]; s.copies = {};
    if (twice) s.doom = more.doom;
    for (const id of new Set([...Object.keys(theirs.copies), ...Object.keys(mine.copies)])) s.copies[id] = twice ? more.copies[id] || 1 : Math.min(3, Math.max(1, (theirs.copies[id] || 0) + (mine.copies[id] || 0) - ((base.copies || {})[id] || 0)));
    return s;
  };

  const owns = (s, x) => x.price === 0 || s.wins >= x.wins || s.owned.includes(x.id);
  const canBuy = (s, x) => x.price > 0 && s.points >= x.price && (x.kind === 'use' ? !x.max || s[x.id] < x.max : !owns(s, x));
  const buy = (s, id) => {
    const x = item(id);
    if (!canBuy(s, x)) return s;
    const t = { ...s, points: s.points - x.price };
    if (x.kind === 'use') t[id]++;
    else { t.owned = [...s.owned, id]; t[x.kind] = id; }
    return t;
  };

  return { LIMITS, LEVELS, level, drillPoints, buildLevel, ITEMS, RARITY, REWARDS, EMPTY, points, item, upgrade, gift, alive, settle, merge, owns, canBuy, buy };
})();

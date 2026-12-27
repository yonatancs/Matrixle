// Points, streaks, streak rewards and the shop. No page code here.
globalThis.MatrixRewards = (() => {
  // Seconds, by the way of solving chosen for the daily round. A round this long earns nothing.
  const LIMITS = { computer: 1200, manual: 1800, paper: 1500 };
  const points = (seconds, correct, streak, mode = 'computer') => Math.max(0, LIMITS[mode] - seconds) * correct * streak;

  // Training pays per solved exercise, by its own time, without the streak. Even the hard
  // level gives a quarter of what one daily answer gives.
  const LEVELS = [
    { id: 'easy', name: 'קל', divide: 20 },
    { id: 'medium', name: 'בינוני', divide: 8 },
    { id: 'hard', name: 'קשה', divide: 4 },
  ];
  const drillPoints = (seconds, level) => Math.floor(Math.max(0, LIMITS.computer - seconds) / LEVELS.find(x => x.id === level).divide);

  // kind: 'use' items are counted and used up, 'skin' and 'marks' are bought once.
  const ITEMS = [
    { id: 'hints', kind: 'use', price: 1500, name: 'רמז', text: 'מציע את פעולת השורה הבאה, או ממלא תשובה אחת.' },
    { id: 'freezes', kind: 'use', price: 5000, max: 3, name: 'הקפאת רצף', text: 'שומרת על הרצף אם פספסתם יום. מופעלת לבד.' },
    { id: 'notebook', kind: 'skin', price: 0, name: 'מחברת' },
    { id: 'sunset', kind: 'skin', price: 6000, name: 'שקיעה' },
    { id: 'chalk', kind: 'skin', price: 12000, name: 'לוח גיר' },
    { id: 'blueprint', kind: 'skin', price: 25000, name: 'שרטוט' },
    { id: 'terminal', kind: 'skin', price: 50000, name: 'טרמינל' },
    { id: 'gold', kind: 'skin', days: 10, name: 'זהב' },
    { id: 'squares', kind: 'marks', price: 0, name: 'ריבועים', marks: ['🟩', '🟨', '🟥'] },
    { id: 'hearts', kind: 'marks', price: 3000, name: 'לבבות', marks: ['💚', '💛', '💔'] },
    { id: 'fruit', kind: 'marks', price: 8000, name: 'פירות', marks: ['🍏', '🍋', '🍎'] },
    { id: 'weather', kind: 'marks', price: 15000, name: 'מזג אוויר', marks: ['🌞', '⛅', '🌧'] },
    { id: 'crowns', kind: 'marks', days: 30, name: 'כתרים', marks: ['👑', '🥈', '🥉'] },
  ];
  const item = id => ITEMS.find(x => x.id === id);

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

  const EMPTY = { v: 2, last: 0, played: 0, streak: 0, longest: 0, best: null, points: 0, hints: 0, freezes: 0, owned: [], skin: 'notebook', marks: 'squares', mode: 'computer', drill: { kind: 'reduce', level: 'easy' } };

  // The first version had other puzzles and no points, so a round already played today may be played again.
  const upgrade = (saved, today) => {
    const s = { ...EMPTY, owned: [], ...saved };
    if (saved && !saved.v && s.last === today) { s.last--; s.streak = Math.max(0, s.streak - 1); s.played--; }
    s.v = 2;
    return s;
  };

  // Accounts that start with points, by username. Given once, so they can be spent like any others.
  const GIFTS = new Map([['admin1', 67000], ['admin2', 67000]]);
  const gift = (s, name) => {
    const points = GIFTS.get(name.toLowerCase());
    return !points || s.gifted ? s : { ...s, points: Math.max(s.points, points), gifted: true };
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

  // Two devices changed the same account while apart: keep the one that is further along.
  const further = (a, b) => (b.last - a.last || b.played - a.played || b.points - a.points) > 0 ? b : a;

  const owns = (s, x) => x.price === 0 || s.owned.includes(x.id);
  const canBuy = (s, x) => x.price > 0 && s.points >= x.price && (x.kind === 'use' ? !x.max || s[x.id] < x.max : !owns(s, x));
  const buy = (s, id) => {
    const x = item(id);
    if (!canBuy(s, x)) return s;
    const t = { ...s, points: s.points - x.price };
    if (x.kind === 'use') t[id]++;
    else { t.owned = [...s.owned, id]; t[x.kind] = id; }
    return t;
  };

  return { LIMITS, LEVELS, drillPoints, ITEMS, REWARDS, EMPTY, points, item, upgrade, gift, alive, settle, further, owns, canBuy, buy };
})();

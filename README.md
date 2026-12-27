# Matrixle

משחק יומי של מטריצות, ברוח Wordle: ארבע חידות חדשות בכל יום, זהות לכולם, על זמן.

1. **דירוג מטריצה**: פעולות שורה עד לצורה המדורגת הקנונית.
2. **מערכת הומוגנית**: דירוג, ואז כמה משתנים חופשיים יש.
3. **כפל מטריצות**.
4. **מטריצה הופכית**, או ״אין הופכית״.

השעון רץ רק בזמן חידה ועוצר בין חידה לחידה. התוצאה, הרצף והשיא נשמרים בדפדפן.

## Running

No build step and no dependencies: open `index.html` in a browser.

To put it online with GitHub Pages: Settings → Pages → Deploy from a branch → `main`, folder `/ (root)`.

## Code

- `js/math.js`: exact fractions, row operations, canonical form, inverse.
- `js/puzzles.js`: generates a round from a seed. The daily seed is the player's local date, so no server is needed. Changing a generator changes the puzzles of every day.
- `js/app.js`: the screens, the clock and the saved results.

Tests (Node 20 or later):

```bash
node --test
```

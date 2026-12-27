# Matrixle

משחק יומי של מטריצות, ברוח Wordle: ארבע חידות חדשות בכל יום, זהות לכולם, על זמן.

1. **דירוג מטריצה**: מערכת `(A|b)` עם `b ≠ 0`. מדרגים לצורה קנונית וכותבים את מרחב הפתרונות.
2. **מערכת הומוגנית**: אותו דבר עם `b = 0`.
3. **כפל מטריצות**.
4. **מטריצה הופכית**: מדרגים את `(A|I)`, או קובעים שאין הופכית.

בחידות הדירוג וההופכית בוחרים איך לפתור: **מחשב** (האתר מחשב כל פעולת שורה), **ידני** (בוחרים פעולות לחץ וממלאים לבד את השורות שהשתנו) או **דף ועט** (כותבים רק את התוצאה).

האתר בודק רק כשלוחצים ״סיימתי״. השעון רץ בזמן חידה ועוצר בין חידה לחידה.

**נקודות:** 1200 פחות הזמן בשניות, כפול מספר התשובות הנכונות, כפול ימי הרצף. מ־20 דקות ומעלה אין נקודות. בחנות קונים בהן רמזים, הקפאות רצף ועיצובים. על רצף של 3, 7, 10, 20, 30, 50 ו־100 ימים מקבלים פרס. הכול נשמר בדפדפן.

**Hard mode:** אימון מחוץ לסיבוב היומי, לפי תרגיל ורמה. מוסיף פחות נקודות, ובלי קשר לרצף.

## Running

No build step and no dependencies: open `index.html` in a browser.

To put it online with GitHub Pages: Settings → Pages → Deploy from a branch → `main`, folder `/ (root)`.

## Code

- `js/math.js`: exact fractions, row operations, canonical form, inverse, solution spaces.
- `js/puzzles.js`: generates puzzles from a seed, at three levels. The daily seed is the player's local date, so no server is needed. Changing a generator can change the puzzles of every day; a test guards against that.
- `js/rewards.js`: points, streaks, streak rewards, Hard mode pay, shop items and prices.
- `js/app.js`: the screens, the clock and the saved results.

Tests (Node 20 or later):

```bash
node --test
```

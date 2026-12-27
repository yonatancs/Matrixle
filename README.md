# Matrixle

משחק יומי של מטריצות, ברוח Wordle: ארבע חידות חדשות בכל יום, זהות לכולם, על זמן.

1. **דירוג מטריצה**: מערכת `(A|b)` עם `b ≠ 0`. מדרגים לצורה קנונית וכותבים את מרחב הפתרונות.
2. **מערכת הומוגנית**: אותו דבר עם `b = 0`.
3. **כפל מטריצות**.
4. **מטריצה הופכית**: מדרגים את `(A|I)`, או קובעים שאין הופכית.

לפני האתגר היומי בוחרים איך לפתור, ואי אפשר להחליף עד סופו: **מחשב** (האתר מחשב כל פעולת שורה), **ידני** (בוחרים פעולות לחץ וממלאים לבד את השורות שהשתנו, חוץ מהחלפת שורות שנעשית לבד) או **דף ועט** (כותבים רק את התוצאה).

האתר בודק רק כשלוחצים ״סיימתי״. באתגר היומי יש תשובה אחת לכל חידה: אם טועים, אין עליה נקודות וממשיכים לבאה. בתרגילי אימון אפשר לתקן. השעון רץ בזמן חידה ועוצר בין חידה לחידה.

**נקודות:** השניות שנשארו, כפול מספר התשובות הנכונות, כפול ימי הרצף. סופרים מתוך 20 דקות ב״מחשב״, 30 ב״ידני״ ו־25 ב״דף ועט״. בחנות קונים בהן רמזים, הקפאות רצף, עיצובים ובגדים לאווטאר. על רצף של 3, 7, 10, 20, 30, 50 ו־100 ימים מקבלים פרס. הכול נשמר בדפדפן, ועם חשבון גם בשרת.

**האווטאר:** לכל שחקן יש דמות שהיא הרצף שלו. המספר עליה הוא ימי הרצף, היא גדלה ונדלקת בימים שבהם מקבלים פרס, ונרדמת כשהרצף נגמר. בחנות צובעים אותה וקונים לה כובעים, בגדים ועוד. ב־1V1 רואים גם את האווטאר של היריב.

**תרגילי אימון:** מחוץ לאתגר היומי, לפי תרגיל ורמה. כאן אפשר להחליף דרך פתרון באמצע. מוסיף פחות נקודות, ובלי קשר לרצף.

**1V1:** מזמינים שחקן לפי שם המשתמש שלו. מי שהזמין בוחר איך פותרים, ושניהם מקבלים את אותה מטריצה. הזמן הקצר מנצח. בלי נקודות ובלי רמזים. צריך חשבון, וההזמנה מופיעה רק כשהאתר פתוח בצד השני.

**למידה:** שישה שיעורים קצרים עם ציורים שאפשר להפעיל: מה זו מטריצה, למה מותר לדרג, איך מדרגים, כמה פתרונות יש, כפל והופכית.

## Running

No build step and no dependencies: open `index.html` in a browser.

To put it online with GitHub Pages: Settings → Pages → Deploy from a branch → `main`, folder `/ (root)`.

## Accounts

Optional: a unique username and a password of 5 characters or more. The site is connected to the Firebase project in `js/config.js`; with empty settings there, it hides accounts. To connect another project:

1. In the [Firebase console](https://console.firebase.google.com) create a project (the free Spark plan is enough).
2. Security → Authentication → Sign-in method → enable **Email/Password**. Players never see an email: each username becomes a made-up address, which is what keeps names unique.
3. Firestore → create a database (Standard edition, ID `(default)`, production mode), then paste `firestore.rules` into its Rules tab and publish. Do this again whenever that file changes.
4. Project settings → Your apps → add a web app, and copy `apiKey` and `projectId` into `js/config.js`. Both are public by design.

A forgotten password cannot be recovered.

## Code

- `js/math.js`: exact fractions, row operations, canonical form, inverse, solution spaces.
- `js/puzzles.js`: generates puzzles from a seed, at three levels. The daily seed is the player's local date, so no server is needed. Changing a generator can change the puzzles of every day; a test guards against that.
- `js/rewards.js`: points, streaks, streak rewards, training pay, shop items and prices.
- `js/avatar.js`: draws the streak avatar as SVG, with everything it can wear. Each drawing has the id of its item in `js/rewards.js`; a test checks that none is missing.
- `js/account.js`: sign-up, sign-in and the saved record of a player, over the Firebase REST API.
- `js/duel.js`: 1V1 invitations and results, one Firestore record per host. Players ask the server every few seconds; there is no push.
- `js/learn.js`: the lessons and their figures.
- `js/app.js`: the screens, the clock and the saved results.

Tests (Node 20 or later):

```bash
node --test
```

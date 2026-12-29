# Matrixle

משחק יומי של מטריצות, ברוח Wordle: ארבע חידות חדשות בכל יום, זהות לכולם, על זמן.

1. **דירוג מטריצה**: מערכת `(A|b)` עם `b ≠ 0`. מדרגים לצורה קנונית וכותבים את מרחב הפתרונות.
2. **מערכת הומוגנית**: אותו דבר עם `b = 0`.
3. **כפל מטריצות**.
4. **מטריצה הופכית**: מדרגים את `(A|I)`, או קובעים שאין הופכית.

לפני האתגר היומי בוחרים איך לפתור, ואי אפשר להחליף עד סופו: **מחשב** (האתר מחשב כל פעולת שורה), **ידני** (בוחרים פעולות לחץ וממלאים לבד את השורות שהשתנו, חוץ מהחלפת שורות שנעשית לבד) או **דף ועט** (כותבים רק את התוצאה).

האתר בודק רק כשלוחצים ״סיימתי״. באתגר היומי יש תשובה אחת לכל חידה: אם טועים, אין עליה נקודות וממשיכים לבאה. בתרגילי אימון אפשר לתקן. השעון רץ בזמן חידה ועוצר בין חידה לחידה.

**נקודות:** השניות שנשארו, כפול מספר התשובות הנכונות, כפול ימי הרצף. סופרים מתוך 20 דקות ב״מחשב״, 30 ב״ידני״ ו־25 ב״דף ועט״. בחנות קונים בהן רמזים, הקפאות רצף, עיצובים ובגדים לאווטאר. על רצף של 3, 7, 10, 20, 30, 50 ו־100 ימים מקבלים פרס. הכול נשמר בדפדפן, ועם חשבון גם בשרת, ומסתנכרן בין מכשירים תוך כ־10 שניות.

**האווטאר:** לכל שחקן יש דמות שהיא הרצף שלו. המספר עליה הוא ימי הרצף, היא גדלה ונדלקת בימים שבהם מקבלים פרס, ונרדמת כשהרצף נגמר. בחנות צובעים אותה וקונים לה כובעים, בגדים ועוד. בקרבות רואים גם את האווטאר של האחרים.

**תרגילי אימון:** מחוץ לאתגר היומי, לפי תרגיל ורמה: קל, בינוני, קשה או Extreme (6 משוואות ב־6 נעלמים, הופכית 4×4). כאן אפשר להחליף דרך פתרון באמצע. מוסיף פחות נקודות, ובלי קשר לרצף.

**קרבות 1V1:** מזמינים חברים, או כל שחקן לפי שם המשתמש, עד 6 שחקנים בקרב. מי שהזמין בוחר תרגיל (פתרון מטריצה, כפל, או בניית מטריצה לשני שחקנים: כל אחד בונה מטריצה בגודל 3 עד 5 והשני פותר אותה), רמה ודרך פתרון, והקרב מתחיל כשכולם לוחצים ״מוכנים״. כולם מקבלים אותה מטריצה והזמן הקצר מנצח. הנקודות כמו בתרגילי אימון, ואין רמזים. אחרי הפתרון הראשון נשארות לאחרים 5, 10, 20 או 60 דקות, לפי הרמה. צריך חשבון, וההזמנה מופיעה רק כשהאתר פתוח בצד השני. על ניצחונות מקבלים חרבות, כתרים ושריון לאווטאר.

**חברים וטופ 5:** חבר מתווסף אחרי שאישר את הבקשה. בדף של חבר רואים את הנקודות, הרצף והניצחונות שלו, ואת כל הקרבות ביניכם. טופ 5 מציג את השחקנים עם הכי הרבה ניצחונות.

**Doom’s Matrixes:** אירוע לשתי קבוצות, מ־29.12.2026 ב־14:30 עד 31.12 ב־20:00 או עד שקבוצה אוספת 5 חתיכות. גם אחרי הניצחון אפשר לפתור עד 31.12 ב־20:00 בשביל התיבות והפרסים, והתוצאה כבר לא משתנה. שש מטריצות אינסוף, תשובה אחת לכל אחת ושעון שלא נעצר: פתרון בזמן נותן אבן ותיבה, ופתרון באיחור רק תיבה. אחרי טעות מחכים 10 דקות למטריצה חדשה. שש אבנים נותנות נקישה, חתיכה אחת ותיבה מיוחדת. התיבות ונקודות הדום פתוחות עד 2.1.2027 ב־12:00.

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
- `js/puzzles.js`: generates puzzles from a seed, at four levels. The daily seed is the player's local date, so no server is needed. Changing a generator can change the puzzles of every day; a test guards against that.
- `js/rewards.js`: points, streaks, streak rewards, training pay, shop items and prices.
- `js/heroes.js`: the drawings of the items that come only from the event's boxes.
- `js/avatar.js`: draws the streak avatar as SVG, with everything it can wear. Each drawing has the id of its item in `js/rewards.js`; a test checks that none is missing.
- `js/icons.js`: the pictures beside the names of the site's parts.
- `js/account.js`: sign-up, sign-in and the saved record of a player, over the Firebase REST API.
- `js/cloud.js`: reading, searching and changing the Firestore records that players share.
- `js/battles.js`: 1V1 battles, one record per battle, which stays as the history. Players ask the server every few seconds; there is no push.
- `js/friends.js`: friends, the card each player shows them, and the table of winners. Points and wins are counted in the browser, so a player with technical skills could fake them.
- `js/learn.js`: the lessons and their figures.
- `js/event.js`: the event Doom's Matrixes: its times, the sides, the stones, the pieces and the boxes. `firestore.rules` has the same times, so change both together. Answers are checked in the browser, so a player with technical skills could fake them.
- `js/doom.js`: the event's pages, with styles in `css/doom.css`.
- `js/story.js`: plays the story of the event Doom's Matrixes, page after page, over the whole screen: a narrator, music, words and 3D pictures. `js/story-kit.js` builds the people, runes and lights, `js/story-scenes.js` has a scene for every page, and `js/story-sound.js` plays the music. All of these are loaded only when a story is opened.
- `js/app.js`: the screens, the clock and the saved results.

Tests (Node 20 or later):

```bash
node --test
```

## Credits

- 3D drawing: [three.js](https://threejs.org) r159, MIT (`js/vendor/three-LICENSE.txt`).
- The narrator is a computer voice, "michael", from the [Phonikud](https://huggingface.co/thewh1teagle/phonikud-tts-checkpoints) text-to-speech models, which are for non-commercial use only (CC-NC). A commercial version of the game needs another voice in `audio/story/`.

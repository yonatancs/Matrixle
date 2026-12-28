// Plays the story of the event: 3D pictures (story-kit.js, story-scenes.js), a narrator, music and text.
// Everything heavy is loaded only when a story is opened.
globalThis.MatrixStory = (() => {
  // The length of the narrator's words in seconds, and the words.
  const PAGES = {
    o1: [12.36, 'דום בילה את חייו כשהסביבה מפחדת ממנו ומתעלמת ממנו בעקבות חוכמתו, בעוד שצפה בהמונים שמריעים למלכם ושליט העולם, טל קינן.'],
    o2: [13.27, 'טל קינן, השליט האבסולוטי של היקום ומלך ממלכת אודיסאה, נכנס לתרדמת פעם במאה שנה כדי לצבור כוח להמשך חייו הנצחיים. עכשיו הוא רדום.'],
    o3: [16.48, 'כדי להעניש את העולם, דום החל בתוכניתו להרוס אותו. בעזרת מתמטיקה, כישופים שחורים והוכחות יוצאות דופן, הוא הוכיח שהעוצמה {א = א₀}. כך הצליח לטייל ברחבי האינסוף ולהגיע לעץ החיים.'],
    o4: [9.2, 'שם הוא השתמש באינדוקציה כדי להוכיח שעוצמת הטבעיים סופית, וכך עקר את לב העולם שמחזיק את המולטיוורס.'],
    o5: [7.13, 'לוקי, שומר עץ העולם, הפריך את הוכחתו בעזרת אינדוקציה, דבר שכמעט עצר את דום.'],
    o6: [12.8, 'אבל דום לא ויתר. הוא הפריך אינדוקציה באינדוקציה, חיסל את לב העולם, ושבר את משפט הממד הראשון והשני. כך התחילו הממדים לקרוס אחד לתוך השני.'],
    o7: [7.37, 'כעת תצטרפו לקרב על גורל היקום. פיצלנו אתכם שווה בשווה: חלק עם דום, וחלק נגדו.'],
    h8: [18.02, 'לוחמים אמיצים! פתרו את שש מטריצות האינסוף. כל מטריצה משחררת אבן אינסוף אחת. עם כל שש האבנים תנקשו בכפפת האינסוף ותקבלו חתיכה זוהרת אחת של טל קינן. כשחמישה מכם ישיגו חתיכות, הוא יתעורר ויציל את היקומים.'],
    d8: [17.53, 'לוחמי דום! פתרו את שש מטריצות האינסוף ואספו את שש האבנים. אחרי הנקישה תקבלו חתיכה אחת של טל קינן, תקרעו אותה ותכשפו אותה בקסם אפל. כשכל חמש החתיכות יהיו אפלות, טל קינן יושמד לנצח.'],
    w1: [6.32, 'חמש חתיכות זוהרות חזרו הביתה. אחת אחרי השנייה, הן מצאו את דרכן אל המלך.'],
    w2: [4.36, 'ואז, בלב הדממה, טל קינן פקח את עיניו.'],
    w3: [6.95, 'דום הטיל עליו את כל כישופיו. אבל טל ידע שכל הוכחה של דום נשענת על הנחה שגויה.'],
    w4: [5.69, 'הוא כפל את הכישוף במטריצת האפס, ומהכוח של דום לא נשאר דבר.'],
    w5: [8.28, 'הממדים חזרו למקומם, לב העולם שב לפעום, והיקומים ניצלו. תודה לכם, לוחמים. יחי המלך!'],
    f1: [4.26, 'חמש חתיכות אפלות הקיפו את המלך הישן.'],
    f2: [5.15, 'דום לחש את ההוכחה האחרונה, והאור של טל קינן התחיל לכבות.'],
    f3: [6.03, 'הוא לא הספיק להתעורר. המלך הפך לאבן, והאבן הפכה לאבק כוכבים.'],
    f4: [6.53, 'הממדים קרסו לממד אחד. ובמרכזו, על כס אחד, נשאר שליט אחד.'],
    f5: [3.84, 'כל הכבוד, לוחמי דום. היקום שלכם.'],
  };
  const LISTS = { open: ['o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7'], heroes: ['h8'], doom: ['d8'], saved: ['w1', 'w2', 'w3', 'w4', 'w5'], lost: ['f1', 'f2', 'f3', 'f4', 'f5'] };
  const LEAD = 0.6, TAIL = { o7: 1.6, w4: 1.5, w5: 2.6, f3: 1.6, f5: 2.6 }, secs = id => LEAD + PAGES[id][0] + (TAIL[id] || 1.1);
  const words = id => PAGES[id][1].replace(/[&<>]/g, '').replace(/\{(.+?)\}/, (_, x) => `<bdi dir="ltr">${x.replace('₀', '<sub>0</sub>')}</bdi>`);

  let ready; const load = () => ready = ready || ['js/vendor/three.min.js', 'js/story-kit.js', 'js/story-scenes.js', 'js/story-sound.js'].reduce((p, src) => p.then(() => new Promise((ok, no) => { const s = document.createElement('script'); s.charset = 'utf-8'; s.src = src; s.onload = ok; s.onerror = () => { ready = null; no(new Error(src)); }; document.head.append(s); })), Promise.resolve());

  // The stage draws page `id` at time t on a canvas, and tells how dark or bright the whole picture is.
  const stage = canvas => {
    const T = globalThis.THREE, K = MatrixStoryKit(T), V = K.V, r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.localClippingEnabled = true;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, 0.1, 400), soft = new T.HemisphereLight(), key = new T.DirectionalLight(), a = new T.PointLight('#fff', 0, 40, 1.8), b = new T.PointLight('#fff', 0, 40, 1.8); scene.add(soft, key, key.target, a, b); scene.fog = new T.Fog('#000', 20, 60); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
    // What metal reflects: a dim room with a few lamps, in the colours of the place.
    const maker = new T.PMREMGenerator(r), rooms = {}, ROOM = { day: ['#8fa8d8', '#ffffff', '#ffe2b0', '#a8d0ff'], dusk: ['#4a3a5a', '#ffd0a8', '#ff9a6a', '#8a90e0'], night: ['#20243f', '#c8d4ff', '#ffd9a0', '#8aa0ff'], gold: ['#3a3350', '#fff0d0', '#ffc870', '#9ab0ff'], green: ['#10241c', '#d0ffe0', '#5dff94', '#a080ff'], red: ['#2e141c', '#ffe0d8', '#ff7a5a', '#a070ff'] };
    const room = n => rooms[n] = rooms[n] || (() => { const e = new T.Scene(), [wall, top, warm, cold] = ROOM[n], lamp = (x, y, z, c, s, p) => { const m = new T.Mesh(new T.BoxGeometry(s, s * 0.5, s), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(p) })); m.position.set(x, y, z); e.add(m); }; e.add(new T.Mesh(new T.SphereGeometry(20, 16, 12), new T.MeshBasicMaterial({ color: wall, side: T.BackSide }))); lamp(0, 9, 0, top, 7, 4); lamp(-9, 3, 5, warm, 4, 4); lamp(9, 2, 3, cold, 4, 4); lamp(0, 1, 12, top, 3, 2.5); return maker.fromScene(e, 0.04).texture; })();
    const cover = { fade: 0, flash: 0, color: '#fff' }; let shake = 0, aspect = 1;
    const E = {
      light({ env = 'night', sky = '#ffffff', soil = '#302838', soft: s = 0.7, key: k = 1.5, color = '#ffffff', from = [3, 9, 8], look = [0, 2, 0], area = 9, a: p = ['#fff', 0, 0, 0, 0], b: q = ['#fff', 0, 0, 0, 0], fog = ['#101020', 20, 70] }) {
        scene.environment = room(env); soft.color.set(sky); soft.groundColor.set(soil); soft.intensity = s; key.color.set(color); key.intensity = k; key.target.position.set(...look); key.position.set(look[0] + from[0], look[1] + from[1], look[2] + from[2]); const c = key.shadow.camera; if (c.right !== area) { c.left = c.bottom = -area; c.right = c.top = area; c.near = 0.5; c.far = 60; c.updateProjectionMatrix(); }
        for (const [l, x] of [[a, p], [b, q]]) { l.color.set(x[0]); l.intensity = x[1]; l.position.set(x[2], x[3], x[4]); } scene.fog.color.set(fog[0]); scene.fog.near = fog[1]; scene.fog.far = fog[2];
      },
      // From a place to a point, so that `wide` units around the point always fit, also on a narrow phone.
      view(from, to, wide = 6, fov = 38) { const p = V(...from), c = V(...to), d = p.sub(c); cam.fov = aspect < 1 ? fov * 1.2 : fov; const has = 2 * Math.tan(cam.fov * Math.PI / 360) * d.length() * aspect; if (has < wide) d.multiplyScalar(wide / has); cam.position.copy(c).add(d); if (cam.position.y < 0.4) cam.position.y = 0.4 * (from[1] > 0) + cam.position.y * (from[1] <= 0); cam.lookAt(c); },
      shake(k) { shake = Math.max(shake, k); }, flash(k, color = '#fff') { if (k > cover.flash) { cover.flash = k; cover.color = color; } }, fade(k) { cover.fade = Math.max(cover.fade, k); },
    };
    const scenes = MatrixStoryScenes(K, E), built = {}, size = V();
    const build = id => built[id] = built[id] || (() => { const g = new T.Group(); scene.add(g); return { g, run: scenes[id](g) }; })();
    return {
      size(w, h, ratio) { aspect = w / h; r.setPixelRatio(ratio); r.setSize(w, h, false); cam.aspect = aspect; cam.setViewOffset(w, h, 0, h * (aspect < 1 ? 0.07 : 0.05), w, h); size.set(w, h, 0); },
      build, frame(id, t) {
        const page = build(id); for (const k in built) built[k].g.visible = k === id; cover.fade = cover.flash = shake = 0; page.run(Math.max(0, t), secs(id)); if (shake) { cam.position.x += shake * Math.sin(t * 71); cam.position.y += shake * Math.sin(t * 83 + 1); cam.rotateZ(shake * 0.05 * Math.sin(t * 59)); } cam.updateProjectionMatrix(); r.render(scene, cam); return cover;
      },
      // Frees the pages that are done.
      drop(id) { const p = built[id]; if (!p) return; delete built[id]; scene.remove(p.g); const people = new Set(); p.g.children.forEach(s => s.children.forEach(o => { if (o.userData.person) people.add(o); })); people.forEach(o => o.parent.remove(o)); p.g.traverse(o => { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material) { if (o.material.map && o.material.map !== K.halo) o.material.map.dispose(); o.material.dispose(); } }); },
      close() { r.dispose(); r.forceContextLoss(); },
    };
  };

  // Opens the story over the whole screen. pages: names of lists. done() is called at the end or on skip.
  const open = async ({ lists, last = 'סיום', done = () => {}, quiet = false }) => {
    if (document.querySelector('.story')) return; const pages = lists.flatMap(l => LISTS[l]), box = document.createElement('div'), before = document.activeElement; if (!document.querySelector('link[data-story]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'css/story.css'; l.dataset.story = ''; document.head.append(l); }
    box.className = 'story'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'סיפור האיוונט'); box.innerHTML = `<canvas></canvas><i class="shade"></i><i class="flash"></i><div class="bars" aria-hidden="true">${pages.map(() => '<i><b></b></i>').join('')}</div><p class="words" aria-live="polite">טוענים את הסיפור…</p><nav><button type="button" data-a="back">הקודם</button><button type="button" data-a="next" class="go">הבא</button><button type="button" data-a="sound" aria-pressed="${!quiet}"></button><button type="button" data-a="skip">דילוג</button></nav>`;
    const $ = s => box.querySelector(s), canvas = $('canvas'), text = $('.words'), flash = $('.flash'), fills = [...box.querySelectorAll('.bars b')], mute = $('[data-a=sound]'), nameSound = () => { mute.textContent = quiet ? 'להפעיל קול' : 'להשתיק'; mute.setAttribute('aria-pressed', !quiet); }; nameSound(); document.body.append(box); document.documentElement.classList.add('in-story');
    let show, at = 0, t = 0, stamp = 0, over = false, paused = false, wait = 0, sound, music, slow = 0, ratio = Math.min(globalThis.devicePixelRatio || 1, 2); const voices = pages.map(id => { const v = new Audio(`audio/story/${id}.mp3`); v.preload = 'auto'; return v; }), Sound = globalThis.AudioContext || globalThis.webkitAudioContext;
    let ctx, main; if (Sound) { ctx = new Sound(); main = ctx.createGain(); main.gain.value = quiet ? 0 : 0.55; main.connect(ctx.destination); }
    const hush = () => { if (music) { const m = music; music = null; m.gain.setTargetAtTime(0, ctx.currentTime, 0.12); setTimeout(() => m.disconnect(), 900); } voices.forEach(v => v.pause()); };
    const end = () => { if (over) return; over = true; hush(); removeEventListener('resize', fit); removeEventListener('keydown', keys); document.removeEventListener('visibilitychange', hidden); setTimeout(() => { if (ctx) ctx.close(); }, 1000); if (show) show.close(); box.remove(); document.documentElement.classList.remove('in-story'); if (before && before.focus) before.focus(); done(); };
    const turn = i => {
      if (i < 0) i = 0; if (i >= pages.length) return end(); hush(); at = i; t = 0; wait = 0; stamp = 0; const id = pages[at]; text.innerHTML = words(id); $('[data-a=back]').disabled = !at; $('[data-a=next]').textContent = at === pages.length - 1 ? last : 'הבא'; fills.forEach((f, k) => { f.style.transform = `scaleX(${k < at ? 1 : 0})`; });
      const v = voices[at]; v.currentTime = 0; v.muted = quiet; v.said = false; if (sound) music = sound.page(id, ctx.currentTime + 0.05, secs(id), main, [LEAD, LEAD + PAGES[id][0]]); pages.forEach((p, k) => { if (k < at - 1 && k >= 0) show.drop(p); });
    };
    const fit = () => { if (show) show.size(box.clientWidth, box.clientHeight, ratio); };
    const hidden = () => { paused = document.hidden; if (ctx) paused ? ctx.suspend() : ctx.resume(); if (paused) voices[at].pause(); else { stamp = 0; if (voices[at].said && !voices[at].ended) voices[at].play().catch(() => {}); } };
    const act = { back: () => turn(t > 2.5 ? at : at - 1), next: () => turn(at + 1), skip: end, sound: () => { quiet = !quiet; nameSound(); voices.forEach(v => { v.muted = quiet; }); if (ctx) { ctx.resume(); main.gain.setTargetAtTime(quiet ? 0 : 0.55, ctx.currentTime, 0.05); } } };
    const keys = e => { if (e.key === 'Escape') end(); else if (e.key === 'ArrowLeft') act.next(); else if (e.key === 'ArrowRight') act.back(); else if (e.key === 'Tab') { const list = [...box.querySelectorAll('nav button:not(:disabled)')], i = list.indexOf(document.activeElement); e.preventDefault(); list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length].focus(); } };
    box.addEventListener('click', e => { const b = e.target.closest('button'); if (b && show) act[b.dataset.a](); else if (b && b.dataset.a === 'skip') end(); }); addEventListener('resize', fit); addEventListener('keydown', keys); document.addEventListener('visibilitychange', hidden); $('[data-a=next]').focus();
    const tick = now => {
      if (over) return; requestAnimationFrame(tick); if (paused) return; const dt = stamp ? Math.min(0.1, (now - stamp) / 1000) : 0, long = stamp ? now - stamp : 16; stamp = now; const v = voices[at], id = pages[at];
      if (t >= LEAD && !v.said) { v.said = true; v.play().catch(() => { v.lost = true; }); }
      // Waits for the narrator if the file is late, but never for long.
      if (v.said && !v.lost && !v.ended && v.readyState < 3 && wait < 4) wait += dt; else t += dt; if (v.said && !v.lost && !v.ended && !v.paused && Math.abs(v.currentTime + LEAD - t) > 0.35) t = v.currentTime + LEAD;
      // A slow phone gets a smaller picture.
      slow = slow * 0.95 + long * 0.05; if (slow > 42 && ratio > 0.8 && t > 1.5) { ratio = Math.max(0.75, ratio * 0.75); slow = 20; fit(); }
      const c = show.frame(id, t); canvas.style.opacity = 1 - c.fade; flash.style.opacity = c.flash; flash.style.background = c.color; fills[at].style.transform = `scaleX(${Math.min(1, t / secs(id))})`; if (t >= secs(id)) turn(at + 1);
    };
    try { await load(); if (over) return; show = stage(canvas); if (ctx) sound = MatrixStorySound(ctx); } catch (e) { text.textContent = 'לא הצלחנו להציג את הסיפור בדפדפן הזה. אפשר לקרוא אותו כאן: ' + pages.map(id => PAGES[id][1].replace(/[{}]/g, '')).join(' '); box.classList.add('plain'); $('[data-a=skip]').textContent = 'סגירה'; $('[data-a=skip]').onclick = end; return; }
    fit(); show.build(pages[0]); turn(0); requestAnimationFrame(tick);
    // Builds the next page a little ahead, so that turning is smooth.
    const ahead = () => { if (over) return; const next = pages[at + 1]; if (next && t > 1) show.build(next); setTimeout(ahead, 700); }; ahead();
  };

  return { PAGES, LISTS, LEAD, secs, words, load, stage, open };
})();

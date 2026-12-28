// What the event's story is built from: materials, glows, runes, the people and small effects.
// Drawn with three.js, which is loaded only when a story is shown. Everything here is a function of
// the time in the scene, so a scene looks the same whenever it is shown and at any speed.
globalThis.MatrixStoryKit = T => {
  const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const rng = seed => () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
  const soft = k => { k = clamp(k); return k * k * (3 - 2 * k); };
  const span = (t, a, b) => soft((t - a) / (b - a)); // 0 before a, 1 after b
  const hump = (t, a, b, c, d) => span(t, a, b) * (1 - span(t, c, d));

  /* ---------- Materials ---------- */
  const mat = (color, more = {}) => new T.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...more });
  const metal = (color, rough = 0.3) => mat(color, { metalness: 1, roughness: rough });
  const lit = (color, power = 1) => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), toneMapped: false });
  const add = (map, color = '#ffffff', opacity = 1) => new T.MeshBasicMaterial({ map, color, opacity, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false });
  const ink = (map, color = '#ffffff') => new T.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, fog: false });
  const put = (parent, geo, material, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, material); o.position.set(x, y, z); o.castShadow = !material.transparent; o.receiveShadow = !material.transparent; parent.add(o); return o; };
  const group = (parent, x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

  const halo = canvas(128, 128, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
  const glow = (parent, color, size, opacity = 1, x = 0, y = 0, z = 0) => {
    const s = new T.Sprite(new T.SpriteMaterial({ map: halo, color, opacity, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
    s.scale.setScalar(size); s.position.set(x, y, z); parent.add(s); return s;
  };
  // Many small lights. at(i, random) gives the first place of each.
  const dust = (parent, n, seed, color, size, at) => {
    const r = rng(seed), pos = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) at(i, r).toArray(pos, 3 * i);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    const p = new T.Points(g, new T.PointsMaterial({ map: halo, color, size, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false })); p.frustumCulled = false; parent.add(p);
    return Object.assign(p, { first: pos.slice(), n, move(f) { const a = g.attributes.position, v = V(); for (let i = 0; i < n; i++) { v.fromArray(this.first, 3 * i); f(v, i); v.toArray(a.array, 3 * i); } a.needsUpdate = true; } });
  };
  const inBall = (r, big) => { const a = r() * TAU, z = 2 * r() - 1, d = big * Math.cbrt(r()), s = Math.sqrt(1 - z * z); return V(d * s * Math.cos(a), d * z, d * s * Math.sin(a)); };
  // A sky from top to bottom, on the inside of a ball.
  const sky = (parent, colors, stars = 0, tint = '#ffffff', seed = 5) => {
    const map = canvas(16, 512, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); colors.forEach((x, i) => g.addColorStop(i / (colors.length - 1), x)); c.fillStyle = g; c.fillRect(0, 0, w, h);
    });
    if (stars) for (const [k, size] of [[0.85, 0.55], [0.15, 1.25]]) dust(parent, Math.round(stars * k * 1.6), seed + Math.round(size * 9), tint, size, (i, r) => { const a = r() * TAU, y = -0.25 + 1.2 * r(), s = Math.sqrt(Math.max(0, 1 - y * y)); return V(Math.cos(a) * s, Math.min(1, y), Math.sin(a) * s).multiplyScalar(112); });
    const o = new T.Mesh(new T.SphereGeometry(120, 32, 20), new T.MeshBasicMaterial({ map, side: T.BackSide, fog: false, toneMapped: false })); parent.add(o); return o;
  };

  /* ---------- Runes, matrices and formulas ---------- */
  // A sign that looks carved: one long line and a few slanted ones.
  const rune = (c, r, x, y, s) => {
    c.beginPath(); c.moveTo(x, y - s); c.lineTo(x, y + s);
    const side = r() < 0.5 ? 1 : -1;
    for (let i = 0, n = 1 + Math.floor(r() * 3); i < n; i++) { const a = y - s + r() * 1.2 * s, d = (r() < 0.3 ? -side : side) * s * 0.62, e = s * (r() < 0.5 ? 0.5 : -0.4); c.moveTo(x, a); c.lineTo(x + d, a + e); if (r() < 0.4) c.lineTo(x, a + 2 * Math.abs(e)); }
    c.stroke();
  };
  const spell = (seed, rows, cols, color = '#6dff9a', cell) => {
    const s = 72, w = cols * s + 90, h = rows * s + 40, map = canvas(w, h, c => {
      const r = rng(seed); c.strokeStyle = c.fillStyle = '#fff'; c.lineCap = 'round'; c.shadowColor = '#fff'; c.shadowBlur = 14; c.lineWidth = 6;
      for (const [x, d] of [[14, 22], [w - 14, -22]]) { c.beginPath(); c.moveTo(x + d, 14); c.lineTo(x, 14); c.lineTo(x, h - 14); c.lineTo(x + d, h - 14); c.stroke(); }
      c.lineWidth = 5; c.font = `600 ${s * 0.72}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const x = 45 + (j + 0.5) * s, y = 20 + (i + 0.5) * s; if (cell !== undefined) c.fillText(cell, x, y + 3); else rune(c, r, x, y, s * 0.31); }
    });
    const o = new T.Mesh(new T.PlaneGeometry(w / 100, h / 100), add(map, color)); return o;
  };
  // pieces: text, or [text, size, drop] for a small sign below the line.
  const formula = (pieces, color = '#ffffff', high = 1) => {
    const px = 120, font = s => `italic 600 ${px * s}px Georgia, 'Times New Roman', serif`, parts = pieces.map(x => (Array.isArray(x) ? x : [x, 1, 0]));
    const m = document.createElement('canvas').getContext('2d'); let w = 80; for (const [t, s] of parts) { m.font = font(s); w += m.measureText(t).width; }
    const h = 230, map = canvas(Math.ceil(w), h, c => { c.direction = 'ltr'; for (const [ink, shade, blur] of [['rgba(0,0,0,.55)', '#000', 34], ['#fff', 'rgba(255,255,255,.75)', 13]]) { let x = 40; c.fillStyle = ink; c.shadowColor = shade; c.shadowBlur = blur; for (const [t, s, d] of parts) { c.font = font(s); c.fillText(t, x, 150 + px * d); x += c.measureText(t).width; } } });
    const o = new T.Mesh(new T.PlaneGeometry(high * w / h, high), ink(map, color)); o.size = [high * w / h, high]; return o;
  };
  const ALEF = '\u05d0'; // drawn as the aleph of set sizes; every device has it
  // A flat picture that can fly apart: at(k) with k from 0 (whole) to 1 (gone).
  const shards = (flat, seed, nx = 9, ny = 3) => {
    const [w, h] = flat.size, r = rng(seed), pos = [], uv = [], tri = [];
    const grid = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => [(i + (i && i < nx ? r() - 0.5 : 0) * 0.7) / nx, (j + (j && j < ny ? r() - 0.5 : 0) * 0.7) / ny]));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]; for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) { tri.push({ p: t.map(([u, v]) => V((u - 0.5) * w, (v - 0.5) * h, 0)), way: V((r() - 0.5) * 4, (r() - 0.65) * 4, (r() - 0.2) * 4), turn: V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(9) }); t.forEach(x => uv.push(...x)); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(tri.length * 9), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const o = new T.Mesh(g, flat.material.clone()); o.frustumCulled = false; const e = new T.Euler();
    o.at = k => { const a = g.attributes.position.array; let i = 0; for (const { p, way, turn } of tri) { const c = V().add(p[0]).add(p[1]).add(p[2]).divideScalar(3); e.set(turn.x * k, turn.y * k, turn.z * k); for (const x of p) { const v = x.clone().sub(c).multiplyScalar(1 - 0.5 * k).applyEuler(e).add(c).addScaledVector(way, k); v.toArray(a, i); i += 3; } } g.attributes.position.needsUpdate = true; o.material.opacity = 1 - span(k, 0.45, 1); };
    o.at(0); return o;
  };

  /* ---------- Light that moves ---------- */
  const rod = new T.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const between = (o, a, b, wide) => { o.position.copy(a); o.lookAt(o.parent ? o.parent.localToWorld(b.clone()) : b); o.scale.set(wide, wide, a.distanceTo(b)); };
  // A ray from a to b: a white core in a coloured sleeve.
  const ray = (parent, color) => {
    const g = group(parent), core = put(g, rod, add(null, '#ffffff', 0.95)), sleeve = put(g, rod, add(null, color, 0.35)), wide = put(g, rod, add(null, color, 0.13)), end = glow(g, color, 3);
    return Object.assign(g, { set(a, b, w, t) { const f = 1 + 0.18 * Math.sin(t * 41) + 0.1 * Math.sin(t * 67); between(core, a, b, w * 0.35 * f); between(sleeve, a, b, w * f); between(wide, a, b, w * 2.1 * f); end.position.copy(b); end.scale.setScalar(w * 22 * f); g.visible = w > 0.002; } });
  };
  // Lightning: a broken line that jumps about twelve times a second.
  const bolt = (parent, color, n = 9) => {
    const g = group(parent), list = Array.from({ length: n }, () => [put(g, rod, add(null, '#ffffff', 0.9)), put(g, rod, add(null, color, 0.4))]);
    return Object.assign(g, { set(a, b, t, wild = 0.5, w = 0.035, seed = 3) {
      const r = rng(seed * 977 + Math.floor(t * 12) * 131 + 1); r(); let from = a.clone();
      list.forEach(([core, sleeve], i) => { const k = (i + 1) / n, to = a.clone().lerp(b, k); if (i < n - 1) to.add(V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(wild)); between(core, from, to, w * 0.5); between(sleeve, from, to, w * 2); from = to; });
    } });
  };

  /* ---------- People ---------- */
  // Each person faces +z with the feet at 0. rest() brings the first pose back, so that every frame
  // starts from the same place. An arm hangs down: x < 0 lifts it forward, z lifts it to the side.
  const curl = (() => { const pts = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU * 1.3; return V(Math.cos(a) * 0.08, (i / 12 - 0.5) * 0.1, Math.sin(a) * 0.08); }); return new T.TubeGeometry(new T.CatmullRomCurve3(pts), 14, 0.034, 5); })();
  const tapered = (points, a, b, seg = 22) => {
    const c = new T.CatmullRomCurve3(points.map(p => V(...p))), g = new T.TubeGeometry(c, seg, 1, 9), pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const k = Math.floor(i / 10) / seg, o = c.getPointAt(k), v = V().fromBufferAttribute(pos, i).sub(o).multiplyScalar(mix(a, b, k)).add(o); pos.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return g;
  };
  const lathe = (parent, material, pts, from = 0, size = TAU, grow = 1, seg = 40) => put(parent, new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x * grow, y)), size === TAU ? seg : 6, from, size), material);

  const cloak = (parent, material, top, wide, long, y, z) => {
    const nx = 14, ny = 14, g = new T.PlaneGeometry(1, 1, nx, ny), o = put(parent, g, material, 0, y, z), a = g.attributes.position;
    o.wave = (t, wind = 0.25, spread = 1) => {
      for (let j = 0, i = 0; j <= ny; j++) for (let k = 0; k <= nx; k++, i++) {
        const u = k / nx - 0.5, v = j / ny, w = mix(top, wide * spread, Math.sqrt(v)), bend = Math.cos(u * Math.PI);
        a.setXYZ(i, u * w, -v * long * (1 - 0.12 * wind * v), -bend * 0.28 * (0.4 + v) - v * v * wind * 1.5 + (1 - bend) * 0.34 * (1 - 0.3 * v) + 0.05 * v * Math.sin(u * 21) + v * 0.13 * (0.4 + wind) * Math.sin(t * 2.6 + u * 5 - v * 4));
      }
      a.needsUpdate = true; g.computeVertexNormals();
    };
    o.wave(0); return o;
  };
  // limb: [shoulder or hip, elbow or knee, hand or foot]
  const limb = (parent, x, y, upper, lower, hang) => { const s = group(parent, x, y, 0), e = group(s, 0, -upper, 0), h = group(e, 0, -lower, 0); hang(s, e, h); return { s, e, h }; };
  const capsule = (r, l) => new T.CapsuleGeometry(r, l, 6, 14);
  const hand = (h, m, side) => { const p = put(h, new T.SphereGeometry(0.13, 16, 12), m, 0, -0.07, 0); p.scale.set(0.75, 1.05, 1); for (let i = 0; i < 4; i++) put(h, capsule(0.033, 0.12), m, 0, -0.22, 0.085 - i * 0.056); const th = put(h, capsule(0.036, 0.09), m, side * -0.02, -0.1, 0.15); th.rotation.x = -0.7; };

  const person = build => {
    const g = group(); g.userData.person = true; const body = group(g), neck = group(body, 0, 2.7, 0), head = group(neck, 0, 0.62, 0); head.scale.setScalar(0.56);
    const a = { g, body, neck, head, parts: {}, ...build({ g, body, neck, head }) }, limbs = ['armP', 'armN', 'legP', 'legN'].map(k => a[k]).filter(Boolean), mats = new Set();
    g.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) mats.add(o.material); }); const own = [...mats].map(m => [m, m.color.clone(), m.emissive.clone(), m.metalness, m.roughness]);
    const cut = new T.Plane(V(0, -1, 0), 1e5), blank = new T.Color(); g.traverse(o => { if (o.isMesh || o.isSprite) o.material.clippingPlanes = [cut]; });
    return Object.assign(a, {
      rest(parent, x = 0, y = 0, z = 0, turn = 0, size = 1) {
        if (g.parent !== parent) parent.add(g); g.visible = true; g.position.set(x, y, z); g.rotation.set(0, turn, 0); g.scale.setScalar(size); body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); neck.rotation.set(0, 0, 0);
        limbs.forEach(l => { l.s.rotation.set(0, 0, 0); l.e.rotation.set(0, 0, 0); l.h.rotation.set(0, 0, 0); }); a.armP.s.rotation.z = 0.16; a.armN.s.rotation.z = -0.16; a.armP.e.rotation.x = a.armN.e.rotation.x = -0.15;
        cut.constant = 1e5; a.tint('#000', 0); if (a.face) a.face({}); return a;
      },
      arm(which, x, z, bend = 0, twist = 0) { const l = which > 0 ? a.armP : a.armN; l.s.rotation.set(x, twist * which, z * which); l.e.rotation.x = -bend; return a; },
      // Mixes every colour towards one, for stone or for light.
      tint(color, k, shine = 0) { blank.set(color); for (const [m, c, e, met, ro] of own) { m.color.copy(c).lerp(blank, k); m.emissive.copy(e).multiplyScalar(1 - k).add(blank.clone().multiplyScalar(shine)); m.metalness = met * (1 - k); m.roughness = mix(ro, 0.95, k); } },
      // Hides everything above this height.
      cut(y) { cut.constant = y; },
    });
  };
  // One smooth head: a ball that is longer and narrower towards the chin.
  const skullOf = (wide, narrow, long) => { const g = new T.SphereGeometry(1, 56, 44), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), d = clamp(-y); a.setXYZ(i, x * (wide - narrow * d * d), y * (y < 0 ? long : 1.04), z * (0.92 - 0.1 * d * d) + 0.1 * d); } g.computeVertexNormals(); return g; };
  const eye = (head, x, white, iris, lidMat, size = 1) => {
    const g = group(head, x, 0.04, 0.8); g.scale.setScalar(size); g.rotation.y = x * 0.62;
    const ball = put(g, new T.SphereGeometry(0.19, 24, 18), white); ball.scale.set(1, 1.1, 0.42);
    const look = group(g), i = put(look, new T.SphereGeometry(0.1, 18, 14), iris, 0, 0, 0.055), p = put(look, new T.SphereGeometry(0.055, 14, 10), lit('#0a0806'), 0, 0, 0.095), s = put(look, new T.SphereGeometry(0.024, 8, 8), lit('#ffffff'), 0.035, 0.045, 0.13); i.scale.z = p.scale.z = 0.5; s.scale.z = 0.4;
    const lid = put(g, new T.SphereGeometry(0.205, 24, 12, 0, TAU, 0, Math.PI / 2), lidMat); lid.scale.set(1.04, 1.12, 0.46); const lash = put(g, new T.TorusGeometry(0.19, 0.017, 6, 18, Math.PI * 0.8), mat('#3a2513'), 0, 0.02, 0.085); lash.rotation.set(-0.2, 0, Math.PI * 1.1); lash.scale.y = 0.6;
    return { open(k, dx = 0, dy = 0) { lid.rotation.x = mix(1.5, -0.62, k); look.visible = k > 0.12; lash.visible = k < 0.15; look.position.set(dx * 0.07, dy * 0.06, -Math.abs(dx) * 0.012); } };
  };

  // The king: light curls that are short at the sides, thin round glasses, a crown and a blue robe.
  const king = () => person(({ body, neck, head }) => {
    const skin = mat('#f0bd98', { roughness: 0.55 }), hair = mat('#ffffff', { roughness: 0.65 }), short = mat('#7a5531', { roughness: 0.95 }), gold = metal('#ffc648', 0.25), blue = mat('#1f4fd0', { roughness: 0.6 }), red = mat('#a8142c', { roughness: 0.6 }), dark = mat('#17120f', { roughness: 0.35, metalness: 0.4 }), fur = mat('#fbf6ea', { roughness: 1 }), navy = mat('#1c2750');
    const skull = put(head, skullOf(0.82, 0.2, 1.27), skin);
    for (const s of [1, -1]) { const e = put(head, new T.SphereGeometry(0.22, 18, 14), skin, s * 0.87, -0.1, -0.02); e.scale.set(0.42, 1.05, 0.72); e.rotation.y = s * 0.35; const cheek = put(head, new T.SphereGeometry(0.2, 16, 12), mat('#efae90', { roughness: 0.6 }), s * 0.43, -0.36, 0.72); cheek.scale.set(1, 0.8, 0.5); cheek.castShadow = false; }
    const nose = put(head, new T.SphereGeometry(0.125, 18, 14), skin, 0, -0.23, 0.96); nose.scale.set(0.95, 0.85, 1.05); const ridge = put(head, capsule(0.075, 0.3), skin, 0, -0.04, 0.89); ridge.rotation.x = -0.24;
    const iris = mat('#6a4a2a', { roughness: 0.25 }), eyes = [1, -1].map(s => eye(head, s * 0.33, mat('#ffffff', { roughness: 0.25 }), iris, skin)), brows = [1, -1].map(s => { const b = put(head, capsule(0.043, 0.25), short, s * 0.35, 0.44, 0.83); b.rotation.set(0, s * 0.38, Math.PI / 2 - s * 0.12); return b; });
    // Mouth: a closed smile, or an open one with teeth.
    const smile = put(head, new T.TorusGeometry(0.27, 0.021, 8, 24, Math.PI * 0.62), mat('#a14a3c'), 0, -0.34, 0.862); smile.rotation.set(-0.12, 0, Math.PI * 1.19);
    const grin = group(head, 0, -0.55, 0.868), lips = new T.Shape(); lips.moveTo(-0.27, 0.06); lips.quadraticCurveTo(0, 0, 0.27, 0.06); lips.quadraticCurveTo(0.17, -0.17, 0, -0.18); lips.quadraticCurveTo(-0.17, -0.17, -0.27, 0.06);
    const teeth = new T.Shape(); teeth.moveTo(-0.235, 0.045); teeth.quadraticCurveTo(0, -0.012, 0.235, 0.045); teeth.quadraticCurveTo(0.15, -0.075, 0, -0.08); teeth.quadraticCurveTo(-0.15, -0.075, -0.235, 0.045); put(grin, new T.ExtrudeGeometry(lips, { depth: 0.04, bevelSize: 0.02, bevelThickness: 0.02, curveSegments: 14 }), mat('#a85a4c')); put(grin, new T.ExtrudeGeometry(teeth, { depth: 0.03, bevelEnabled: false, curveSegments: 14 }), mat('#ffffff', { roughness: 0.3 }), 0, 0, 0.055); grin.rotation.x = -0.1; grin.scale.set(0.9, 0.85, 1); [skull, nose, ridge].forEach(o => { o.castShadow = false; });
    // Glasses.
    const lens = [1, -1].map(s => { const r = put(head, new T.TorusGeometry(0.3, 0.026, 10, 40), dark, s * 0.36, 0.03, 1.0); r.rotation.y = s * 0.16; const l = put(head, new T.CircleGeometry(0.29, 30), new T.MeshStandardMaterial({ color: '#cfe4ff', transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0.4 }), s * 0.36, 0.03, 0.995); l.rotation.y = s * 0.16; const temple = put(head, new T.CylinderGeometry(0.022, 0.022, 0.92, 8), dark, s * 0.76, 0.06, 0.52); temple.rotation.set(Math.PI / 2, 0, s * 0.2); return l; });
    const bridge = put(head, new T.TorusGeometry(0.09, 0.024, 8, 14, Math.PI), dark, 0, 0.05, 1.03); bridge.scale.y = 0.6;
    // Hair: short at the sides and the back, and curls on top.
    const cap = put(head, new T.SphereGeometry(1, 40, 24, Math.PI / 2 + 0.98, TAU - 1.96, 0, 1.92), short); cap.scale.set(0.885, 1.07, 0.965);
    const r = rng(77), tones = ['#8a5f36', '#a5763f', '#6f4a28', '#c0915a', '#94683a'], n = 620, curls = new T.InstancedMesh(curl, hair, n), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), tone = new T.Color(); let i = 0;
    while (i < n) {
      const a = r() * TAU, y = 0.34 + 0.66 * Math.sqrt(r()), s = Math.sqrt(1 - y * y), x = s * Math.cos(a), z = s * Math.sin(a); if (z > 0.3 && y < 0.66 + 0.08 * Math.cos(x * 9)) continue; if (z < 0.1 && y < 0.46 + 0.2 * r()) continue;
      const d = 1.02 + 0.17 * r() * span(y, 0.3, 0.9); e.set(r() * TAU, r() * TAU, r() * TAU); m4.compose(V(x * d * 0.9, y * d * 1.07, z * d * 0.96), q.setFromEuler(e), V(1, 1, 1).multiplyScalar(0.95 + 0.75 * r())); curls.setMatrixAt(i, m4); curls.setColorAt(i, tone.set(tones[Math.floor(r() * tones.length)])); i++;
    }
    curls.castShadow = curls.receiveShadow = true; curls.frustumCulled = false; head.add(curls);
    // Crown.
    const crown = group(head, 0, 1.12, -0.04); crown.rotation.x = -0.1; put(crown, new T.CylinderGeometry(0.79, 0.71, 0.24, 40, 1, true), Object.assign(gold.clone(), { side: T.DoubleSide })); for (const y of [-0.12, 0.12]) put(crown, new T.TorusGeometry(y < 0 ? 0.715 : 0.795, 0.036, 8, 40), gold, 0, y, 0).rotation.x = Math.PI / 2;
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + TAU / 4, x = Math.cos(a), z = Math.sin(a), spike = put(crown, new T.ConeGeometry(0.17, 0.46, 4), gold, x * 0.82, 0.32, z * 0.82); spike.scale.z = 0.35; spike.rotation.y = -a + Math.PI / 2; put(crown, new T.SphereGeometry(0.06, 12, 10), gold, x * 0.82, 0.58, z * 0.82); const gem = put(crown, new T.SphereGeometry(0.075, 12, 10), mat(['#e0203c', '#2fa8ff'][k % 2], { roughness: 0.1, emissive: ['#5a0010', '#00305a'][k % 2] }), x * 0.76, 0, z * 0.76); gem.scale.y = 1.25; }
    put(neck, capsule(0.17, 0.2), skin, 0, 0.06, 0.02);
    // Robe.
    const shape = [[1.02, 0.02], [0.98, 0.1], [0.84, 0.6], [0.68, 1.15], [0.54, 1.62], [0.5, 1.78], [0.56, 2.05], [0.6, 2.32], [0.52, 2.55], [0.26, 2.72]];
    lathe(body, blue, shape); lathe(body, red, shape, -0.3, 0.6, 1.012); for (const s of [1, -1]) lathe(body, gold, shape, s * 0.33 - 0.035, 0.07, 1.025); lathe(body, gold, [[1.05, 0], [1.05, 0.13], [0.99, 0.15]]); lathe(body, gold, [[0.53, 1.68], [0.57, 1.72], [0.57, 1.84], [0.53, 1.88]]); put(body, new T.SphereGeometry(0.12, 16, 12), mat('#e0203c', { roughness: 0.1, emissive: '#5a0010' }), 0, 1.78, 0.56);
    lathe(body, navy, [[0.3, 2.74], [0.36, 2.64], [0.2, 2.82]]);
    const collar = put(body, new T.TorusGeometry(0.42, 0.135, 12, 36), fur, 0, 2.6, 0); collar.rotation.x = Math.PI / 2 + 0.12; collar.scale.set(1.25, 1.05, 0.95); for (const s of [1, -1]) lathe(body, fur, [[0.54, 1.86], [0.62, 1.9], [0.68, 2.1], [0.71, 2.34], [0.62, 2.6], [0.4, 2.66]], s * 0.42 - 0.17, 0.34);
    for (let k = 0; k < 22; k++) { const a = k * 2.4, up = (k % 3 - 1) * 0.08; put(body, new T.SphereGeometry(0.024, 6, 6), dark, Math.cos(a) * 0.68, 2.6 + up - Math.sin(a) * 0.06, Math.sin(a) * 0.57); }
    const arms = [1, -1].map(s => limb(body, s * 0.58, 2.42, 0.62, 0.58, (a, b, h) => { put(a, new T.SphereGeometry(0.24, 18, 14), blue); put(a, new T.CylinderGeometry(0.21, 0.19, 0.6, 18), blue, 0, -0.32, 0); put(b, new T.SphereGeometry(0.19, 16, 12), blue); put(b, new T.CylinderGeometry(0.19, 0.29, 0.52, 20, 1, true), Object.assign(blue.clone(), { side: T.DoubleSide }), 0, -0.26, 0); put(b, new T.CylinderGeometry(0.27, 0.27, 0.03, 20), red, 0, -0.47, 0); const c = put(b, new T.TorusGeometry(0.29, 0.035, 8, 24), gold, 0, -0.52, 0); c.rotation.x = Math.PI / 2; hand(h, skin, s); }));
    const cape = cloak(body, mat('#8e1026', { side: T.DoubleSide, roughness: 0.7 }), 1.25, 2.5, 2.62, 2.56, -0.28);
    const shine = [1, -1].map(s => glow(head, '#ffd76a', 0.01, 0, s * 0.34, 0.05, 1.08));
    return { armP: arms[0], armN: arms[1], cape, crown,
      // open: the eyes, mood: -1 angry to 1 happy, grin: an open smile, light: eyes that shine
      face({ open = 1, x = 0, y = 0, mood = 0.3, teeth: t = false, light = 0 }) { eyes.forEach(w => w.open(open, x, y)); brows.forEach((b, k) => { const s = k ? -1 : 1; b.position.y = 0.44 + 0.05 * Math.max(0, mood) - 0.05 * Math.max(0, -mood); b.rotation.z = Math.PI / 2 - s * (0.12 + 0.05 * mood) + s * 0.42 * Math.max(0, -mood); }); smile.visible = !t; grin.visible = t; smile.scale.y = mix(0.45, 1, clamp(mood * 0.5 + 0.5)); iris.emissive.set('#ffb020').multiplyScalar(light * 2); shine.forEach(g => { g.material.opacity = light; g.scale.setScalar(0.01 + 1.7 * light); }); lens.forEach(l => { l.material.opacity = 0.13 + 0.3 * light; }); } };
  });

  // Doom: a steel mask with green eyes, a green hood, tunic and cape, and steel arms and legs.
  const doom = () => person(({ body, neck, head }) => {
    const steel = metal('#aeb6c2', 0.42), dim = metal('#6b7482', 0.42), green = mat('#176b38', { roughness: 0.8 }), deep = mat('#0e4a26', { roughness: 0.85, side: T.DoubleSide }), gold = metal('#f0b53a', 0.28), belt = mat('#4b2f1a', { roughness: 0.6 }), black = lit('#020403'), eyeMat = lit('#58ff8a', 1.6);
    const mask = put(head, new T.SphereGeometry(1, 36, 28), steel); mask.scale.set(0.82, 1.02, 0.88); const jaw = put(head, new T.CylinderGeometry(0.62, 0.4, 0.66, 8), steel, 0, -0.62, 0.2); jaw.scale.z = 0.95; jaw.rotation.y = Math.PI / 8;
    const plate = put(head, new T.CylinderGeometry(0.8, 0.7, 0.62, 24, 1, true, -1, 2), Object.assign(steel.clone(), { side: T.DoubleSide }), 0, -0.02, 0.12);
    const brow = put(head, new T.TorusGeometry(0.72, 0.1, 8, 24, 1.75), dim, 0, 0.3, 0.2); brow.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.875);
    const eyes = [1, -1].map(s => { const h = put(head, new T.BoxGeometry(0.36, 0.2, 0.06), black, s * 0.32, 0.08, 0.86); h.rotation.set(0, s * 0.4, s * 0.12); const e = put(head, new T.SphereGeometry(0.07, 14, 10), eyeMat, s * 0.31, 0.08, 0.89); e.scale.set(1.5, 0.8, 0.5); return e; }), shine = [1, -1].map(s => glow(head, '#58ff8a', 0.9, 0.7, s * 0.31, 0.08, 0.98));
    const nose = put(head, new T.ConeGeometry(0.17, 0.46, 4), steel, 0, -0.16, 0.92); nose.rotation.set(-0.12, Math.PI / 4, 0); put(head, new T.BoxGeometry(0.5, 0.17, 0.08), black, 0, -0.56, 0.79); for (let i = -2; i <= 2; i++) put(head, new T.BoxGeometry(0.035, 0.18, 0.05), dim, i * 0.095, -0.56, 0.83);
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) put(head, new T.SphereGeometry(0.045, 8, 8), dim, s * (0.7 - i * 0.05), 0.16 - i * 0.2, 0.5 + i * 0.05);
    // Hood: a deeper ball with an opening, and a thick hem around the opening.
    const open = 0.92, hood = put(head, new T.SphereGeometry(1.2, 40, 26, Math.PI / 2 + open, TAU - 2 * open, 0, 2.35), Object.assign(green.clone(), { side: T.DoubleSide })); hood.scale.set(0.94, 1.08, 1);
    const top = put(head, new T.SphereGeometry(1.2, 30, 10, 0, TAU, 0, 0.8), green); top.scale.set(0.95, 1.09, 1.01);
    const hem = []; for (let i = 0; i <= 28; i++) { const k = i / 28, th = 0.56 + Math.abs(k - 0.5) * 2 * 1.75, ph = open * Math.sin(Math.min(1, Math.abs(k - 0.5) * 2 * 3.6) * Math.PI / 2) * (k < 0.5 ? 1 : -1); hem.push(V(Math.sin(ph) * Math.sin(th) * 1.13, Math.cos(th) * 1.3, Math.cos(ph) * Math.sin(th) * 1.2)); } put(head, new T.TubeGeometry(new T.CatmullRomCurve3(hem), 48, 0.085, 8), green);
    put(neck, capsule(0.2, 0.2), dim, 0, 0.02, 0);
    const shape = [[0.74, 0.98], [0.66, 1.3], [0.52, 1.66], [0.52, 1.8], [0.62, 2.2], [0.62, 2.45], [0.3, 2.72]]; lathe(body, Object.assign(green.clone(), { side: T.DoubleSide }), shape); lathe(body, belt, [[0.54, 1.62], [0.59, 1.64], [0.59, 1.83], [0.54, 1.85]]); put(body, new T.BoxGeometry(0.3, 0.27, 0.08), gold, 0, 1.735, 0.57); put(body, new T.BoxGeometry(0.15, 0.13, 0.1), belt, 0, 1.735, 0.57); const strap = put(body, new T.TorusGeometry(0.6, 0.045, 8, 40), belt, 0, 2.1, 0); strap.rotation.set(Math.PI / 2, 0.62, 0);
    lathe(body, deep, [[0.98, 2.16], [0.86, 2.4], [0.62, 2.62], [0.36, 2.8]]); for (const s of [1, -1]) { const d = put(body, new T.CylinderGeometry(0.15, 0.15, 0.07, 22), gold, s * 0.46, 2.4, 0.71); d.rotation.set(Math.PI / 2 - 0.45, 0, s * -0.5); const c = put(body, new T.SphereGeometry(0.07, 12, 10), gold, s * 0.48, 2.43, 0.77); void c; } put(body, new T.TorusGeometry(0.42, 0.025, 6, 20, Math.PI), gold, 0, 2.42, 0.72).rotation.set(0.35, 0, Math.PI);
    const joint = (a, b, h, s, r) => { put(a, new T.SphereGeometry(r * 1.22, 18, 14), steel); put(a, new T.CylinderGeometry(r, r * 0.86, 0.56, 16), steel, 0, -0.32, 0); for (const y of [-0.2, -0.36, -0.5]) put(a, new T.TorusGeometry(r * 0.98, 0.022, 6, 20), dim, 0, y, 0).rotation.x = Math.PI / 2; put(b, new T.SphereGeometry(r * 1.02, 16, 12), dim); put(b, new T.CylinderGeometry(r * 0.88, r * 1.12, 0.44, 16), steel, 0, -0.27, 0); };
    const arms = [1, -1].map(s => limb(body, s * 0.62, 2.4, 0.62, 0.56, (a, b, h) => { joint(a, b, h, s, 0.17); put(b, new T.CylinderGeometry(0.21, 0.25, 0.1, 18), mat('#1d2329', { roughness: 0.7, metalness: 0.5 }), 0, -0.48, 0); hand(h, steel, s); }));
    const legs = [1, -1].map(s => limb(body, s * 0.27, 1.32, 0.64, 0.6, (a, b, h) => { joint(a, b, h, s, 0.2); const f = put(h, new T.SphereGeometry(0.21, 18, 12), steel, 0, 0.03, 0.1); f.scale.set(0.85, 0.6, 1.5); }));
    const cape = cloak(body, deep, 1.5, 3, 2.62, 2.58, -0.3); void plate;
    return { armP: arms[0], armN: arms[1], legP: legs[0], legN: legs[1], cape, face({ light = 1 }) { eyeMat.color.set('#58ff8a').multiplyScalar(0.3 + 1.4 * light); shine.forEach(g => { g.material.opacity = 0.7 * light; g.scale.setScalar(0.55 + 0.45 * light); }); eyes.forEach(e => { e.scale.y = 0.45 + 0.35 * light; }); } };
  });

  // Loki, who guards the tree: a golden helmet with long horns, a green coat and a sceptre.
  const loki = () => person(({ body, neck, head }) => {
    const skin = mat('#f3d3bd', { roughness: 0.55 }), gold = metal('#ffc13a', 0.24), coat = mat('#1f7a45', { roughness: 0.7 }), black = mat('#14161c', { roughness: 0.7 }), hair = mat('#15110f', { roughness: 0.5 });
    const skull = put(head, skullOf(0.78, 0.26, 1.3), skin); const nose = put(head, new T.ConeGeometry(0.11, 0.42, 8), skin, 0, -0.12, 0.93); nose.rotation.x = -0.18; [skull, nose].forEach(o => { o.castShadow = false; });
    const eyes = [1, -1].map(s => eye(head, s * 0.31, mat('#ffffff', { roughness: 0.25 }), mat('#2fa060', { roughness: 0.25 }), skin, 0.92)); const brows = [1, -1].map(s => { const b = put(head, capsule(0.035, 0.26), hair, s * 0.33, 0.35, 0.83); b.rotation.set(0, s * 0.4, Math.PI / 2 + s * 0.22); return b; }); void brows;
    const mouth = put(head, new T.TorusGeometry(0.22, 0.02, 8, 20, Math.PI * 0.5), mat('#8c4a44'), 0.04, -0.4, 0.855); mouth.rotation.set(-0.1, 0, Math.PI * 1.27);
    const long = put(head, new T.SphereGeometry(1.02, 30, 22, Math.PI / 2 + 1.15, TAU - 2.3, 0.6, 1.9), hair); long.scale.set(0.92, 1.28, 0.98);
    const cap = put(head, new T.SphereGeometry(1.06, 36, 22, Math.PI / 2 + 0.8, TAU - 1.6, 0, 1.6), gold); cap.scale.set(0.86, 1.06, 0.96); const crest = put(head, new T.SphereGeometry(1.07, 30, 10, 0, TAU, 0, 0.98), gold); crest.scale.set(0.86, 1.06, 0.96); const visor = put(head, new T.ConeGeometry(0.2, 0.5, 3), gold, 0, 0.5, 0.86); visor.rotation.set(Math.PI + 0.15, 0, 0); visor.scale.z = 0.4;
    for (const s of [1, -1]) { put(head, tapered([[s * 0.42, 0.72, 0.55], [s * 0.72, 1.25, 0.95], [s * 0.92, 2, 0.75], [s * 0.86, 2.7, 0.1], [s * 0.66, 3.05, -0.75]], 0.17, 0.02), gold); const guard = put(head, new T.BoxGeometry(0.09, 0.62, 0.34), gold, s * 0.8, -0.2, 0.34); guard.rotation.z = s * 0.12; }
    put(neck, capsule(0.16, 0.22), skin, 0, 0.05, 0.02);
    const shape = [[0.95, 0.02], [0.86, 0.5], [0.66, 1.15], [0.5, 1.68], [0.55, 2.05], [0.58, 2.35], [0.46, 2.58], [0.24, 2.74]]; lathe(body, coat, shape); lathe(body, black, shape, -0.32, 0.64, 1.012); for (const s of [1, -1]) lathe(body, gold, shape, s * 0.35 - 0.03, 0.06, 1.024); lathe(body, gold, [[0.52, 1.6], [0.57, 1.64], [0.57, 1.78], [0.52, 1.82]]); lathe(body, gold, [[0.99, 0], [0.99, 0.09], [0.93, 0.11]]);
    for (let i = 0; i < 3; i++) { const v = put(body, new T.TorusGeometry(0.3 - i * 0.05, 0.028, 6, 14, Math.PI), gold, 0, 2.44 - i * 0.2, 0.52 - i * 0.01); v.rotation.set(0.25, 0, Math.PI); } for (const s of [1, -1]) { const p = put(body, new T.SphereGeometry(0.3, 20, 10, 0, TAU, 0, 1.4), gold, s * 0.58, 2.42, 0); p.rotation.z = s * -0.35; }
    const arms = [1, -1].map(s => limb(body, s * 0.57, 2.4, 0.62, 0.58, (a, b, h) => { put(a, new T.CylinderGeometry(0.18, 0.17, 0.6, 16), coat, 0, -0.32, 0); put(b, new T.SphereGeometry(0.17, 14, 12), coat); put(b, new T.CylinderGeometry(0.17, 0.2, 0.5, 16), black, 0, -0.27, 0); for (const y of [-0.3, -0.46]) put(b, new T.TorusGeometry(0.195, 0.026, 6, 20), gold, 0, y, 0).rotation.x = Math.PI / 2; hand(h, skin, s); }));
    const staff = group(arms[0].h, 0, -0.12, 0.04); staff.rotation.x = Math.PI / 2; put(staff, new T.CylinderGeometry(0.035, 0.035, 3, 10), gold, 0, 0.2, 0); put(staff, tapered([[0, 1.6, 0], [0.16, 1.85, 0], [0.12, 2.15, 0], [-0.1, 2.35, 0]], 0.07, 0.01), gold); const gem = put(staff, new T.SphereGeometry(0.1, 14, 12), lit('#ffe07a', 1.4), 0, 1.85, 0), gemGlow = glow(staff, '#ffd25a', 1.4, 0.8, 0, 1.85, 0); void gem;
    const cape = cloak(body, mat('#0f5a30', { side: T.DoubleSide }), 1.2, 2.3, 2.5, 2.54, -0.26);
    return { armP: arms[0], armN: arms[1], cape, gem: gemGlow, staff, face({ open = 1, x = 0, y = 0 }) { eyes.forEach(e => e.open(open, x, y)); } };
  });

  // Points on the skin of a person as they stand now, for turning into dust.
  const ashes = (parent, who, n, color, size, seed = 9) => {
    who.g.updateWorldMatrix(true, true); const list = [], r = rng(seed), v = V(), m = new T.Matrix4();
    who.g.traverse(o => { if (!o.isMesh || !o.visible || o.material.transparent) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (o.isInstancedMesh) { o.getMatrixAt(i % o.count, m); v.applyMatrix4(m); } list.push(o.localToWorld(v.clone())); } });
    return dust(parent, n, seed, color, size, (i, q) => { void q; return parent.worldToLocal(list[Math.floor(r() * list.length)]); });
  };

  // The heart of the world, and a piece of the king.
  const heart = parent => {
    const s = new T.Shape(); s.moveTo(0, -0.95); s.bezierCurveTo(-1.5, 0.1, -0.95, 1.15, 0, 0.5); s.bezierCurveTo(0.95, 1.15, 1.5, 0.1, 0, -0.95);
    const g = group(parent), m = mat('#e8142c', { roughness: 0.3, emissive: '#c0102a', emissiveIntensity: 0.6 }), o = put(g, new T.ExtrudeGeometry(s, { depth: 0.35, bevelSize: 0.16, bevelThickness: 0.2, bevelSegments: 5, curveSegments: 20 }).center(), m), a = glow(g, '#ff7a5a', 6, 0.7), b = glow(g, '#ffd07a', 3, 0.6);
    return Object.assign(g, { beat(t, k = 1) { const p = Math.pow(Math.max(0, Math.sin(t * 5)), 6) * 0.13 + Math.pow(Math.max(0, Math.sin(t * 5 - 0.9)), 6) * 0.08; o.scale.setScalar(1 + p); m.emissiveIntensity = (0.35 + 2.4 * p) * k; a.material.opacity = (0.5 + 2 * p) * k; b.material.opacity = 0.5 * k; o.rotation.y = 0.35 * Math.sin(t * 0.8); } });
  };
  const crystal = (parent, seed = 1) => {
    const g = group(parent), geo = new T.IcosahedronGeometry(0.42, 0), r = rng(seed * 31 + 7), p = geo.attributes.position, seen = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(x => x.toFixed(2)).join(); seen[k] = seen[k] || [0.6 + 0.5 * r(), 1.2 + 0.9 * r(), 0.6 + 0.5 * r()]; p.setXYZ(i, p.getX(i) * seen[k][0], p.getY(i) * seen[k][1], p.getZ(i) * seen[k][2]); } geo.computeVertexNormals();
    const m = new T.MeshStandardMaterial({ color: '#ffc845', emissive: '#ff9a14', emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.1, flatShading: true }), o = put(g, geo, m), a = glow(g, '#ffcf5a', 3.2, 0.75), edge = new T.LineSegments(new T.EdgesGeometry(geo), new T.LineBasicMaterial({ color: '#fff6d8', transparent: true, opacity: 0.8 })); o.add(edge);
    // dark: 0 alive and shining, 1 dead and black
    return Object.assign(g, { stone: o, set(dark, t = 0) { m.color.set('#ffc845').lerp(new T.Color('#0c0a12'), dark); m.emissive.set('#ff9a14').lerp(new T.Color('#1b4a26'), dark); m.emissiveIntensity = mix(0.55 + 0.15 * Math.sin(t * 3 + seed), 0.35, dark); a.material.color.set('#ffcf5a').lerp(new T.Color('#2fae5a'), dark); a.material.opacity = mix(0.6, 0.3, dark); edge.material.color.set('#fff6d8').lerp(new T.Color('#4be08a'), dark); o.rotation.y = t * 0.8 + seed; } });
  };
  const GEMS = ['#2f8bff', '#ffd21f', '#ff2f3f', '#a63cff', '#27d06a', '#ff8a1f'];
  const gem = (parent, i, size = 0.3) => { const g = group(parent), o = put(g, new T.OctahedronGeometry(size, 1), new T.MeshStandardMaterial({ color: GEMS[i], emissive: GEMS[i], emissiveIntensity: 0.5, roughness: 0.12, flatShading: true })); o.scale.y = 1.35; const a = glow(g, GEMS[i], size * 8, 0.5); return Object.assign(g, { stone: o, glow: a }); };

  return { T, TAU, V, rng, clamp, mix, soft, span, hump, mat, metal, lit, add, ink, put, group, canvas, halo, glow, dust, inBall, sky, rune, spell, formula, ALEF, shards, between, rod, ray, bolt, tapered, lathe, capsule, cloak, king, doom, loki, ashes, heart, crystal, gem, GEMS };
};

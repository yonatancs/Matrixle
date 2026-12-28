// The avatar: a matrix cell that lives off the daily streak. It grows on the same days that give
// streak prizes, and wears what was bought in the shop. Returns SVG text. No page code here.
globalThis.MatrixAvatar = (() => {
  const INK = '#14213f';
  // What it looks like from this many days in a row: its size, and the fire behind it, from the outside in.
  const STAGES = [
    { days: 0, name: 'ישן', size: 0.7 },
    { days: 1, name: 'תינוק', size: 0.7 },
    { days: 3, name: 'ניצוץ', size: 0.76, fire: 0.82, colors: ['#ffb13d'] },
    { days: 7, name: 'להבה', size: 0.82, fire: 0.9, colors: ['#ff8a2b', '#ffd23c'] },
    { days: 10, name: 'מדורה', size: 0.88, fire: 1, colors: ['#ee4b1f', '#ff9a2e', '#ffe27a'] },
    { days: 20, name: 'זיקוקים', size: 0.92, fire: 1, colors: ['#e0262f', '#ff7a2b', '#ffd23c'], stars: 3 },
    { days: 30, name: 'להבה כחולה', size: 0.96, fire: 1, colors: ['#1f55d8', '#3fa2ff', '#b5ecff'], stars: 3 },
    { days: 50, name: 'להבה סגולה', size: 1, fire: 1, colors: ['#6a27c9', '#c04be8', '#ffb3ec'], stars: 5 },
    { days: 100, name: 'אגדה', size: 1, fire: 1, colors: ['url(#av-fire)', '#fff3b0'], stars: 7 },
  ];
  const stage = streak => STAGES.reduce((last, x) => (streak >= x.days ? x : last));

  // Each part by the id of its shop item. The body is a cell from (50,78) to (150,186).
  // colors: [body, arms and feet, face], and for some a fourth: {skin: over the body, back: behind it, grow}.
  const COLORS = {
    blue: ['#7fa8ff', '#4f7de8'], green: ['#84dc9f', '#43b16b'], pink: ['#ffa6cb', '#ec6fa4'], orange: ['#ffb56e', '#ee8838'],
    purple: ['#c09cf8', '#9469dd'], red: ['#ff8b7d', '#de5347'], white: ['#fbfaf4', '#d9d5c6'], night: ['#444f78', '#2d3558', '#ffffff'],
    goldie: ['url(#av-gold)', '#d99a17'], rainbow: ['url(#av-rainbow)', '#9a6bea'],
  };
  const p = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
  const o = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
  const NONE = 'stroke="none"', THIN = 'stroke-width="2.5"';
  const line = (d, color = INK, width = 3.5) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
  const star = (x, y, r, fill, more = '') => p(`M${x} ${y - r}Q${x + r * 0.16} ${y - r * 0.16} ${x + r} ${y}Q${x + r * 0.16} ${y + r * 0.16} ${x} ${y + r}Q${x - r * 0.16} ${y + r * 0.16} ${x - r} ${y}Q${x - r * 0.16} ${y - r * 0.16} ${x} ${y - r}Z`, fill, more);

  const crown = (metal, dark, tips, gems) => p('M60 88L54 40L80 60L100 30L120 60L146 40L140 88Q100 98 60 88Z', metal) + line('M61 78Q100 88 139 78', dark, 3)
    + o(100, 70, 6, gems[0], THIN) + o(76, 67, 4.5, gems[1], THIN) + o(124, 67, 4.5, gems[1], THIN) + [[54, 39], [100, 29], [146, 39]].map(([x, y]) => o(x, y, 5, tips, THIN)).join('');
  const leaf = ([x, y, turn]) => `<ellipse cx="${x}" cy="${y}" rx="11" ry="5.5" fill="#54b56b" stroke-width="2.5" transform="rotate(${turn} ${x} ${y})"/>`;
  const HATS = {
    flower: [0, 1, 2, 3, 4].map(i => o(132 + 10 * Math.sin(i * 1.257), 82 - 10 * Math.cos(i * 1.257), 7.5, '#ff7fb0', THIN)).join('') + o(132, 82, 6, '#ffd23c', THIN),
    cap: p('M58 84Q56 44 100 44Q144 44 142 84Z', '#e5484d') + line('M100 44Q82 56 80 84', '#b22f38', 3) + p('M96 78Q152 70 174 86Q150 95 96 90Z', '#b22f38') + o(100, 43, 5, '#b22f38'),
    beanie: o(100, 36, 11, '#ffffff') + p('M58 82Q58 42 100 42Q142 42 142 82Z', '#2fa39a') + p('M62 70H138Q147 70 147 80Q147 90 138 90H62Q53 90 53 80Q53 70 62 70Z', '#ffffff') + [70, 85, 100, 115, 130].map(x => line(`M${x} 74V86`, '#b9c4d6', 3)).join(''),
    party: p('M70 86L100 18L130 86Q100 96 70 86Z', '#8b5be8') + line('M87 48L117 56M79 66L126 74', '#ffd23c', 6) + line('M70 86L100 18L130 86Q100 96 70 86Z') + o(100, 18, 9, '#ffd23c'),
    headphones: line('M46 108Q44 58 100 58Q156 58 154 108', INK, 13) + line('M46 108Q44 58 100 58Q156 58 154 108', '#ff5a5f', 6.5) + p('M40 92H52Q56 92 56 98V122Q56 128 52 128H40Q32 124 32 110Q32 96 40 92Z', '#ff5a5f') + p('M160 92H148Q144 92 144 98V122Q144 128 148 128H160Q168 124 168 110Q168 96 160 92Z', '#ff5a5f'),
    graduate: p('M64 62V84Q100 98 136 84V62Z', '#2b3350') + p('M100 34L166 56L100 78L34 56Z', '#3a456b') + line('M100 56L152 64V88', '#ffd23c', 3.5) + p('M147 86H157L159 102H145Z', '#ffd23c', THIN),
    tophat: p('M66 78L62 24Q100 14 138 24L134 78Z', '#2b3350') + p('M65 62Q100 70 135 62L134 78H66Z', '#d8344a') + p('M44 80Q44 74 52 74H148Q156 74 156 80Q156 90 148 90H52Q44 90 44 80Z', '#2b3350'),
    wizard: p('M62 82Q84 46 92 8Q108 22 126 20Q114 32 138 82Z', '#4a3bb5') + star(98, 50, 10, '#ffd23c', NONE) + star(116, 68, 7, '#ffd23c', NONE) + star(84, 72, 5, '#ffd23c', NONE) + p('M34 84Q34 74 100 74Q166 74 166 84Q166 94 100 94Q34 94 34 84Z', '#4a3bb5'),
    crown: crown('#ffcf3a', '#c98d0f', '#fff3b8', ['#e5484d', '#3fa2ff']),
    laurel: [[52, 98, -80], [150, 98, 80], [55, 82, -55], [147, 82, 55], [68, 71, -28], [134, 71, 28], [85, 66, -8], [117, 66, 8]].map(leaf).join('') + o(101, 67, 6, '#ffcf3a', THIN),
    'bronze-crown': crown('#d98a4e', '#9a5526', '#f3c39a', ['#54b56b', '#ffe27a']),
    'silver-crown': crown('#d5deea', '#8f9db3', '#ffffff', ['#3fa2ff', '#c09cf8']),
    'diamond-crown': crown('#a9ecff', '#3fa2ff', '#ffffff', ['#ffffff', '#ff8fd0']) + star(150, 58, 9, '#ffffff', THIN) + star(48, 62, 7, '#ffffff', THIN) + star(118, 24, 6, '#ffffff', THIN),
    helmet: p('M98 48Q92 18 128 14Q156 12 164 34Q136 28 116 52Z', '#e5484d') + p('M46 104Q40 46 100 46Q160 46 154 104H142Q138 90 100 90Q62 90 58 104Z', '#c3cddc') + line('M100 47V90', '#8792a8', 4) + [66, 82, 118, 134].map(x => o(x, x > 80 && x < 120 ? 80 : 84, 2.5, '#8792a8', NONE)).join(''),
  };
  const heart = x => p(`M${x} 128C${x - 26} 112 ${x - 18} 94 ${x - 8} 95Q${x} 96 ${x} 103Q${x} 96 ${x + 8} 95C${x + 18} 94 ${x + 26} 112 ${x} 128Z`, '#ff4f7b');
  const FACES = {
    glasses: [79, 121].map(x => o(x, 110, 17, '#ffffff', 'fill-opacity=".45"')).join('') + line('M96 108Q100 104 104 108M62 106L51 102M138 106L149 102'),
    moustache: p('M100 125C92 116 76 118 68 130C80 138 94 137 100 130C106 137 120 138 132 130C124 118 108 116 100 125Z', '#5a3a26', THIN),
    shades: p('M58 98H97L94 114Q92 124 78 124Q62 124 60 112Z', INK) + p('M142 98H103L106 114Q108 124 122 124Q138 124 140 112Z', INK) + line('M96 100H104M58 100L50 98M142 100L150 98') + line('M68 104L64 114M112 104L109 112', '#ffffff', 3),
    eyepatch: line('M52 92L150 122', INK, 4) + p('M104 101Q121 94 138 105Q138 126 121 128Q105 124 104 101Z', INK),
    'hearts-glasses': heart(79) + heart(121) + line('M96 106H104M61 104L51 100M139 104L149 100') + line('M71 101L69 106M113 101L111 106', '#ffffff', 3),
  };
  // back: behind the body. sleeve: the colour of the arms.
  const SHIRT = 'M50 138Q100 152 150 138V158Q150 186 122 186H78Q50 186 50 158Z', COLLAR = 'M47 132Q100 152 153 132V144Q100 165 47 144Z';
  const CLOTHES = {
    stripes: { sleeve: '#ffffff', front: p(SHIRT, '#ffffff', NONE) + line('M50 151Q100 164 150 151M50 165Q100 176 150 165M60 180Q100 188 140 180', '#e5484d', 6) + line(SHIRT) },
    scarf: { front: p('M64 146L82 150L80 184H60Z', '#d8344a') + line('M62 172H81', '#ffd23c', 5) + p(COLLAR, '#e5484d') + line('M70 141L68 153M90 146L89 157M112 146L113 157M132 141L134 153', '#ffd23c', 4) },
    hoodie: { sleeve: '#5b6ee1', back: p('M42 140Q38 84 62 78H138Q162 84 158 140Z', '#4454bd'), front: p(SHIRT, '#5b6ee1') + p(COLLAR, '#4454bd') + line('M84 156V172M116 156V172', '#ffffff', 3.5) },
    overalls: { sleeve: '#ffd23c', front: p(SHIRT, '#ffd23c') + p('M62 136L74 140V152H126V140L138 136V152L150 156V158Q150 186 122 186H78Q50 186 50 158V156L62 152Z', '#3f74c4') + o(68, 150, 4, '#ffe27a', THIN) + o(132, 150, 4, '#ffe27a', THIN) },
    suit: { sleeve: '#2b3350', front: p(SHIRT, '#2b3350') + p('M78 146L100 184L122 146Q100 152 78 146Z', '#ffffff') + p('M100 149L84 141V157ZM100 149L116 141V157Z', '#e5484d') + o(100, 149, 4, '#e5484d') },
    cape: { back: p('M54 128Q22 170 20 198Q60 188 100 196Q140 188 180 198Q178 170 146 128Z', '#c42a3a'), front: p('M48 132Q100 150 152 132V141Q100 160 48 141Z', '#e5484d') + o(100, 151, 6, '#ffd23c') },
    armor: { sleeve: '#c3cddc', front: p(SHIRT, '#c3cddc') + line('M100 156V186M52 168Q100 180 148 168', '#8792a8', 3) + p(COLLAR, '#8792a8') + [62, 81, 119, 138].map(x => o(x, x > 80 && x < 120 ? 152 : 148, 2.5, '#eef2f8', NONE)).join('') },
    space: { sleeve: '#eef2f8', front: p(SHIRT, '#eef2f8') + p(COLLAR, '#b8c4d8') + o(64, 168, 4.5, '#e5484d', THIN) + line('M134 163H143M134 171H142', '#3fa2ff', 4) },
  };
  // In the raised hand, which is at (170,126). A list for more: [in the hand, behind the body, whether it covers the hand].
  const sword = (blade, middle, guard, grip, behind = '') => `<g transform="rotate(12 170 126)">${behind}${p('M161 104V46L170 28L179 46V104Z', blade)}${line('M170 44V98', middle, 3)}${p('M152 101H188Q192 106 188 111H152Q148 106 152 101Z', guard)}${p('M165 111H175V136H165Z', grip, THIN)}${o(170, 140, 6, guard, THIN)}</g>`;
  const HOLDS = {
    pencil: `<g transform="rotate(14 170 126)">${p('M163 76H177V134H163Z', '#ffd23c') + p('M163 76L170 58L177 76Z', '#ffe9c4') + p('M168 63L170 58L172 63Z', INK, NONE) + p('M163 134H177V142H163Z', '#ff8fb4')}</g>`,
    balloon: line('M170 128Q176 100 172 76', INK, 2.5) + p('M172 72L166 80H178Z', '#e5484d', THIN) + p('M172 74Q150 60 152 38Q154 18 173 18Q192 18 193 38Q193 60 172 74Z', '#ff5a5f') + line('M163 32Q165 26 171 25', '#ffffff', 4),
    icecream: p('M157 94H185L171 134Z', '#e9a95c') + line('M163 104L176 118M179 104L167 119', '#b97a32', 2.5) + o(171, 86, 15, '#ff9fc6') + o(171, 68, 11, '#fff3d6') + o(171, 55, 5, '#e5484d', THIN),
    calculator: p('M154 76H186Q190 76 190 80V126Q190 130 186 130H154Q150 130 150 126V80Q150 76 154 76Z', '#5d6b8f') + p('M156 82H184V94H156Z', '#c9f2d3', THIN) + [0, 1, 2].flatMap(i => [0, 1, 2].map(j => `<rect x="${156 + 10 * j}" y="${99 + 9 * i}" width="7" height="6" rx="1.5" fill="${j === 2 ? '#ff9a2e' : '#ffffff'}" stroke="none"/>`)).join(''),
    wand: line('M166 136L180 82', INK, 8) + line('M166 136L180 82', '#8a5a3a', 3.5) + star(183, 66, 19, '#ffd23c') + star(158, 78, 6, '#ffd23c', NONE) + star(194, 98, 5, '#ffd23c', NONE),
    trophy: line('M156 74Q144 74 146 86Q148 96 160 98M186 74Q198 74 196 86Q194 96 182 98', INK, 8) + line('M156 74Q144 74 146 86Q148 96 160 98M186 74Q198 74 196 86Q194 96 182 98', '#ffcf3a', 3) + p('M155 66H187V86Q187 106 171 108Q155 106 155 86Z', '#ffcf3a') + p('M167 108H175V118H183V127H159V118H167Z', '#e0a21b') + star(171, 85, 9, '#ffffff', NONE),
    'wood-sword': sword('#e0ab70', '#b97a32', '#a56a3a', '#6b442a'),
    sword: sword('#e6edf6', '#a9b6cc', '#8792a8', '#6b442a'),
    'fire-sword': sword('#ffb03a', '#fff3b0', '#3a456b', '#e0262f', p('M170 4Q176 22 188 34Q190 28 189 22Q204 52 194 82Q190 102 170 106Q150 102 146 82Q142 60 152 42Q153 50 158 52Q156 24 170 4Z', '#ee4b1f')),
    'legend-sword': sword('url(#av-rainbow)', '#ffffff', '#ffcf3a', '#6a27c9') + star(162, 40, 8, '#ffe27a', THIN) + star(205, 62, 9, '#ffe27a', THIN) + star(158, 84, 6, '#ffe27a', THIN),
    shield: p('M145 84Q163 84 171 74Q179 84 197 84V112Q196 136 171 147Q146 136 145 112Z', '#e6edf6') + p('M152 91Q164 90 171 83Q178 90 190 91V112Q189 130 171 139Q153 130 152 112Z', '#3f74c4', THIN) + star(171, 106, 14, '#ffcf3a', THIN),
  };

  // The event's items are in a file of their own.
  const HERO = globalThis.MatrixHeroes({ p, o, line, star, INK, NONE, THIN, SHIRT, COLLAR });
  Object.assign(COLORS, HERO.color); Object.assign(HATS, HERO.hat); Object.assign(FACES, HERO.face); Object.assign(CLOTHES, HERO.clothes); Object.assign(HOLDS, HERO.hold);

  const DEFS = `<defs>${HERO.defs}<linearGradient id="av-gold" x2="0" y2="1"><stop stop-color="#fff0a6"/><stop offset=".55" stop-color="#ffcf3a"/><stop offset="1" stop-color="#eda71c"/></linearGradient>
    <linearGradient id="av-rainbow" x2="1" y2="1">${['#ff7a7a', '#ffb25e', '#ffe36b', '#8fe08a', '#74c7ff', '#b594ff'].map((c, i) => `<stop offset="${i / 5}" stop-color="${c}"/>`).join('')}</linearGradient>
    <linearGradient id="av-fire">${['#ff2f56', '#ff8a1f', '#ffd21f', '#2fbf62', '#2486ff', '#9b3fe6'].map((c, i) => `<stop offset="${0.08 + i * 0.17}" stop-color="${c}"/>`).join('')}</linearGradient></defs>`;
  const FIRE = 'M100 6C110 34 134 36 141 58C149 51 152 43 150 34C177 62 188 96 184 132C181 172 150 197 100 197C50 197 19 172 16 132C14 102 25 84 40 68C41 81 47 88 56 90C53 56 86 42 100 6Z';
  const SPARKS = [[22, 60], [180, 48], [62, 26], [10, 104], [192, 100], [136, 14], [36, 34]];

  // Only for the first in the table of winners: a turning light, coins that go around, and golden brackets.
  const CHAMPION = `<radialGradient id="av-light" gradientUnits="userSpaceOnUse" cx="100" cy="110" r="124"><stop offset=".35" stop-color="#ffcf3a"/><stop offset=".75" stop-color="#ffd95e" stop-opacity=".85"/><stop offset="1" stop-color="#ffe27a" stop-opacity="0"/></radialGradient>
    <g class="turn"><g ${NONE}>${p('M100 110L83 -13H117Z', 'url(#av-light)').repeat(12).replace(/<path/g, (() => { let i = 0; return () => `<path transform="rotate(${30 * i++} 100 110)"`; })())}</g>
    ${[0, 72, 144, 216, 288].map(a => `<g transform="rotate(${a} 100 110)"><g class="coin"><g transform="rotate(${-a} 100 6)">${o(100, 6, 13, 'url(#av-gold)', THIN)}<text x="100" y="12.5" text-anchor="middle" fill="${INK}" stroke="none">1</text></g></g></g>`).join('')}</g>
    ${['M10 14H-8V198H10', 'M190 14H208V198H190'].map(d => line(d, INK, 15) + line(d, 'url(#av-gold)', 8)).join('')}${star(-8, 14, 13, '#ffffff', THIN)}${star(208, 14, 13, '#ffffff', THIN)}`;

  const at = (table, id) => (Object.hasOwn(table, id) ? table[id] : null); // ids can come from another player
  // look: {streak, color, hat, face, clothes, hold}, and first for the first in the table of winners. mood: 'asleep', 'waiting' or 'happy'.
  // plain: full size, without the fire and the number, for showing goods in the shop.
  const draw = (look, { mood = 'waiting', plain = false, label = '' } = {}) => {
    const streak = Math.max(0, Math.floor(+look.streak) || 0), s = plain ? { size: 1 } : stage(streak), [body, limb, ink = INK, more = {}] = at(COLORS, look.color) || COLORS.blue, [held, worn = '', glove] = [at(HOLDS, look.hold) || ''].flat();
    const clothes = at(CLOTHES, look.clothes) || {}, asleep = mood === 'asleep', sleeve = clothes.sleeve || limb, text = String(Math.min(streak, 9999)), w = 16 + 9.5 * text.length;
    const BODY = 'M78 78H122Q150 78 150 106V158Q150 186 122 186H78Q50 186 50 158V106Q50 78 78 78Z';
    const arm = (d, x, y, held = '', bare = true) => line(d, INK, 19) + line(d, sleeve, 12) + held + (bare ? o(x, y, 8.5, limb) : '');
    const eyes = asleep ? line('M71 111Q79 118 87 111M113 111Q121 118 129 111', ink, 4)
      : [79, 121].map(x => `<g class="eye"><ellipse cx="${x}" cy="110" rx="7.5" ry="9.5" fill="${ink}" stroke="none"/>${o(x + 2.5, 106, 3, ink === INK ? '#ffffff' : INK, NONE)}</g>`).join('');
    const mouth = asleep ? `<ellipse cx="100" cy="126" rx="3.5" ry="4" fill="${ink}" stroke="none"/>` : mood === 'happy' ? p('M89 122Q100 126 111 122Q110 137 100 137Q90 137 89 122Z', '#8c2740', `stroke="${ink}" stroke-width="3"`) : line('M93 125Q100 131 107 125', ink, 3.5);
    const fire = !s.fire || asleep ? '' : `<g transform="translate(100 194) scale(${s.fire}) translate(-100 -194)"><g class="fire">${s.colors.map((c, i) => `<path d="${FIRE}" fill="${c}" stroke="none" transform="translate(100 197) scale(${1 - 0.13 * i}) translate(-100 -197)"/>`).join('')}</g></g>${SPARKS.slice(0, s.stars || 0).map(([x, y]) => star(x, y, 9, '#ffe27a', THIN)).join('')}`;
    return `<svg class="avatar ${mood}" viewBox="0 ${198 - 198 * s.size} 200 ${6 + 198 * s.size}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${DEFS}
      <g transform="translate(100 198) scale(${s.size}) translate(-100 -198)" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round">${look.first ? CHAMPION : ''}${fire}<g class="self"><g${more.grow ? ` transform="translate(100 198) scale(${more.grow}) translate(-100 -198)"` : ''}>${more.back || ''}${worn}${clothes.back || ''}
        ${p('M62 184H92V192Q92 199 84 199H66Q58 199 58 192Q58 186 62 184ZM138 184H108V192Q108 199 116 199H134Q142 199 142 192Q142 186 138 184Z', limb)}
        ${arm('M54 146Q38 149 33 164', 33, 165)}
        ${p(BODY, body, NONE)}${more.skin || ''}${clothes.front || ''}${line(BODY)}
        ${mood === 'happy' ? o(64, 124, 6, '#ff6f91', 'stroke="none" fill-opacity=".55"') + o(136, 124, 6, '#ff6f91', 'stroke="none" fill-opacity=".55"') : ''}${eyes}${mouth}${at(FACES, look.face) || ''}
        ${plain || !streak ? '' : `<rect x="${100 - w / 2}" y="156" width="${w}" height="23" rx="4" fill="#ffffff" stroke-width="2.5"/><text x="100" y="173.5" text-anchor="middle" fill="${INK}" stroke="none">${text}</text>`}
        ${at(HATS, look.hat) || ''}${arm('M146 146Q162 144 168 130', 170, 126, held, !glove)}
        ${asleep ? '<text class="zzz" x="158" y="84" fill="#14213f" stroke="none">z<tspan dy="-16" font-size="30">z</tspan></text>' : ''}</g></g></g></svg>`;
  };

  // The look as one short text, to show it to the other player in 1V1.
  const PARTS = ['color', 'hat', 'face', 'clothes', 'hold'];
  const pack = look => [look.streak, ...PARTS.map(k => look[k])].join();
  const unpack = text => { const [streak, ...ids] = String(text || '').split(','); return { streak: +streak || 0, ...Object.fromEntries(PARTS.map((k, i) => [k, ids[i] || ''])) }; };

  return { STAGES, PARTS, stage, draw, pack, unpack, DRAWN: { color: COLORS, hat: HATS, face: FACES, clothes: CLOTHES, hold: HOLDS } };
})();

// The pictures beside the names of the site's parts, in the style of the avatar: flat colours
// inside a dark outline. SVG text by name. No page code here.
globalThis.MatrixIcons = (() => {
  const INK = '#14213f';
  const p = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
  const line = (d, color = INK, width = 3) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
  const o = (x, y, r, fill, more = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
  const NONE = 'stroke="none"';

  const sword = (turn, grip) => `<g transform="translate(0 4) rotate(${turn} 32 25)">${p('M27 42V10L32 2L37 10V42Z', '#e3eaf4')}${line('M32 11V40', '#a9b6cb', 2)}${p('M29 46H35V57H29Z', grip)}${p('M21 41H43Q46 44 43 47H21Q18 44 21 41Z', '#ffcf3a')}${o(32, 59, 3.5, '#ffcf3a')}</g>`;
  // A small matrix cell with a face, like the avatar.
  const pal = (x, y, size, color) => `<g transform="translate(${x} ${y})">${p(`M7 0H${size - 7}Q${size} 0 ${size} 7V${size - 7}Q${size} ${size} ${size - 7} ${size}H7Q0 ${size} 0 ${size - 7}V7Q0 0 7 0Z`, color)}${[0.32, 0.68].map(t => o(size * t, size * 0.42, 2.6, INK, NONE)).join('')}${line(`M${size * 0.36} ${size * 0.63}Q${size * 0.5} ${size * 0.8} ${size * 0.64} ${size * 0.63}`, INK, 2.6)}</g>`;
  const plate = (x, y, h) => p(`M${x + 2} ${y}H${x + 6}Q${x + 8} ${y} ${x + 8} ${y + 2}V${y + h - 2}Q${x + 8} ${y + h} ${x + 6} ${y + h}H${x + 2}Q${x} ${y + h} ${x} ${y + h - 2}V${y + 2}Q${x} ${y} ${x + 2} ${y}Z`, h > 25 ? '#9b6bea' : '#c5a4fa');

  const ICONS = {
    battle: sword(-45, '#4f7de8') + sword(45, '#e5484d'),
    friends: pal(29, 8, 29, '#ffa6cb') + pal(6, 23, 34, '#7fa8ff'),
    top: p('M5 38H23V59H5Z', '#d5deea') + p('M41 44H59V59H41Z', '#e09a62') + p('M23 27H41V59H23Z', '#ffcf3a') + line('M29.5 38L33 35V48', INK, 3.4)
      + p('M32 3L35.2 10L42.6 10.8L37.1 15.8L38.6 23.1L32 19.4L25.4 23.1L26.9 15.8L21.4 10.8L28.8 10Z', '#ffcf3a'),
    train: `<g transform="rotate(-28 32 32)">${p('M14 28.5H50V35.5H14Z', '#d5deea') + plate(3, 22, 20) + plate(53, 22, 20) + plate(11, 16, 32) + plate(45, 16, 32)}</g>`,
    learn: p('M4 15Q19 9 32 16Q45 9 60 15V53Q45 47 32 54Q19 47 4 53Z', '#43b16b') + p('M9 11Q22 7 32 14V49Q22 42 9 46Z', '#ffffff') + p('M55 11Q42 7 32 14V49Q42 42 55 46Z', '#ffffff')
      + line('M15 20Q21 19 26 22M15 28Q21 27 26 30M49 20Q43 19 38 22M49 28Q43 27 38 30', '#8fa3c4', 2.6),
    shop: line('M22 24V16Q22 5 32 5Q42 5 42 16V24', INK, 3.6) + p('M11 20H53L57 54Q57 59 52 59H12Q7 59 7 54Z', '#ff9a4d') + p('M32 28L35.4 35.6L43.6 36.5L37.4 42L39.2 50.1L32 46L24.8 50.1L26.6 42L20.4 36.5L28.6 35.6Z', '#ffffff', 'stroke-width="2.4"'),
  };
  return Object.fromEntries(Object.entries(ICONS).map(([name, art]) => [name, `<svg class="icon" viewBox="0 0 64 64" aria-hidden="true" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${art}</svg>`]));
})();

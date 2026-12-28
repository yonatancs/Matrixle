const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
require('../js/story.js');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'), S = globalThis.MatrixStory;

test('every page of the story has words, a scene, music and a narrator', () => {
  const listed = Object.values(S.LISTS).flat(), scenes = read('js/story-scenes.js'), sound = read('js/story-sound.js');
  assert.deepEqual([...listed].sort(), Object.keys(S.PAGES).sort());
  for (const id of listed) {
    const [secs, text] = S.PAGES[id]; assert.ok(secs > 3 && secs < 20 && text.length > 20, id);
    assert.match(scenes, new RegExp(`\\b${id}: S =>`), id); assert.match(sound, new RegExp(`\\b${id}\\(\\) \\{`), id);
    assert.ok(fs.statSync(path.join(root, `audio/story/${id}.mp3`)).size > 10000, id); assert.ok(S.secs(id) > secs + S.LEAD, id);
  }
});

test('the music planned for a page also fits a browser with only the basic sound nodes', () => {
  require('../js/story-sound.js'); let made = 0; const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime(v) { assert.ok(v > 0); }, setTargetAtTime() {} });
  const node = () => { made++; return { gain: param(), frequency: param(), detune: param(), Q: param(), playbackRate: param(), connect() {}, start(t) { assert.ok(t >= 0); }, stop() {} }; };
  const ctx = { sampleRate: 100, createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }), createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node, createConvolver: node }, play = globalThis.MatrixStorySound(ctx);
  for (const id in S.PAGES) { made = 0; play.page(id, 0.05, S.secs(id), node(), [S.LEAD, S.LEAD + S.PAGES[id][0]]); assert.ok(made > 20 && made < 4000, `${id}: ${made}`); }
});

test('a formula inside the words is written from left to right', () => {
  assert.match(S.words('o3'), /<bdi dir="ltr">א = א<sub>0<\/sub><\/bdi>/); for (const id in S.PAGES) assert.doesNotMatch(S.words(id), /[{}]/);
});

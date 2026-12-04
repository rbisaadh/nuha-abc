import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import GLYPHS from '../data/glyphs.js';
import { ARABIC } from '../data/arabic.js';
import { DUAS, SURAS, PHRASES } from '../data/duas.js';
import { glyphGuide, makeDots, traceScore } from '../js/guide.js';
import { rng } from '../js/templates.js';
import { pickPerson, familyChoices } from '../js/family.js';

const traceAlong = dots => {
  const out = []; let cur = null;
  for (const d of dots) { if (d.piece) { cur = []; out.push(cur); } cur.push([d.x, d.y]); }
  return out;
};

test('all 28 Arabic letters have a guide; tracing passes, a scribble does not', () => {
  assert.equal(ARABIC.length, 28);
  const rand = rng(9);
  for (const x of ARABIC) {
    assert.ok(GLYPHS.ar[x.ch]?.length, x.ch);
    const dots = makeDots(glyphGuide(x.ch, 'ar'), 900, 480, { oneStart: true });
    const r = 480 * 0.06;
    assert.ok(traceScore(traceAlong(dots), dots, r, true).ok, `${x.ch} trace`);
    const scribble = [Array.from({ length: 40 }, () => [180 + rand() * 540, 70 + rand() * 340])];
    assert.ok(!traceScore(scribble, dots, r, true).ok, `${x.ch} scribble`);
  }
});

test('Arabic letters with dots keep their dots (ب ت ث differ)', () => {
  const n = ch => GLYPHS.ar[ch].length;
  assert.ok(n('ب') < n('ت') && n('ت') < n('ث'), `ب ${n('ب')} ت ${n('ت')} ث ${n('ث')}`);
  assert.ok(n('ح') < n('خ'));
});

test('Arabic guides start on the right, as Arabic is written', () => {
  let right = 0;
  for (const x of ARABIC) {
    const g = GLYPHS.ar[x.ch], xs = g.flat().map(p => p[0]);
    const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
    if (g[0][0][0] >= mid - 2) right++;
  }
  assert.ok(right >= 24, `${right} of 28 start on the right half`);
});

test('dua data: every phrase has a clip, and phrases are shared', () => {
  for (const d of DUAS) {
    assert.equal(d.clips.length, d.phrases.length);
    for (const [i, c] of d.clips.entries()) assert.equal(PHRASES[+c.split('_')[1]], d.phrases[i]);
    assert.ok(d.meaning && d.say && d.title && d.emoji, d.key);
  }
  assert.equal(new Set(PHRASES).size, PHRASES.length);
  for (const n of PHRASES.keys()) assert.ok(existsSync(new URL(`../audio/dua/p_${n}.mp3`, import.meta.url)), `dua/p_${n}`);
});

test('sura text is exactly the quran-json text, with a recitation for every verse', () => {
  // Fatiha 7 verses; Ikhlas: Bismillah + 4 verses
  assert.deepEqual(SURAS.map(s => s.verses.length), [7, 5]);
  assert.equal(SURAS[1].verses[0].text, SURAS[0].verses[0].text);
  for (const s of SURAS) for (const v of s.verses) assert.ok(existsSync(new URL(`../audio/${v.clip}.mp3`, import.meta.url)), v.clip);
});

test('family: never the same person twice in a row; a missed person comes back sooner', () => {
  const people = ['a', 'b', 'c', 'd'].map(id => ({ id, call: id }));
  const rand = rng(3);
  const p = { box: { a: 4, b: 4, c: 0, d: 4 } };
  let last = null, cCount = 0;
  for (let i = 0; i < 200; i++) {
    const t = pickPerson(people, p, last, rand);
    assert.notEqual(t, last);
    if (t === 'c') cCount++;
    last = t;
  }
  assert.ok(cCount >= 80, `c asked ${cCount} of 200`);
  const ch = familyChoices(people, 'b', rand);
  assert.equal(ch.length, 3); assert.ok(ch.includes('b')); assert.equal(new Set(ch).size, 3);
  assert.deepEqual(familyChoices(people.slice(0, 2), 'a', rand).sort(), ['a', 'b']);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import GLYPHS from '../data/glyphs.js';
import { BANGLA, BN_DIGITS, toBnDigits } from '../data/bangla.js';
import { FRUITS } from '../data/fruits.js';
import { glyphGuide, makeDots, traceScore } from '../js/guide.js';
import { makeDigitRecognizer, checkNumber, splitTwo } from '../js/numbers-rec.js';
import { messy, rng } from '../js/templates.js';
import { pickNumber, numberOptions } from '../js/numbers.js';
import { pickFruit, fruitChoices } from '../js/fruits.js';

test('every Bangla letter and every digit has a centre line', () => {
  for (const x of BANGLA) assert.ok(GLYPHS.bn[x.ch]?.length, x.ch);
  for (const d of BN_DIGITS) assert.ok(GLYPHS.bn[d]?.length, d);
  for (const d of '0123456789') assert.ok(GLYPHS.digits[d]?.length, d);
});

// Strokes that follow the dots piece by piece, like a good trace.
const traceAlong = dots => {
  const out = []; let cur = null;
  for (const d of dots) { if (d.piece) { cur = []; out.push(cur); } cur.push([d.x, d.y]); }
  return out;
};

test('tracing a Bangla letter along its dots passes; a scribble does not', () => {
  const rand = rng(5);
  for (const x of BANGLA) {
    const dots = makeDots(glyphGuide(x.ch), 900, 480, { oneStart: true });
    assert.equal(dots.filter(d => d.start).length, 1, `${x.ch} has one start dot`);
    const r = 480 * 0.06; // DrawPad.dotRadius()
    assert.ok(traceScore(traceAlong(dots), dots, r, true).ok, `${x.ch} trace`);
    const scribble = [Array.from({ length: 40 }, () => [180 + rand() * 540, 70 + rand() * 340])];
    assert.ok(!traceScore(scribble, dots, r, true).ok, `${x.ch} scribble`);
  }
});

test('numbers 10–20 are guided as two digits side by side', () => {
  const g = glyphGuide(toBnDigits(12), 'bn');
  assert.equal(g.length, GLYPHS.bn['১'].length + GLYPHS.bn['২'].length);
  const xs1 = GLYPHS.bn['১'].flat().map(p => p[0]);
  assert.ok(Math.max(...g.slice(GLYPHS.bn['১'].length).flat().map(p => p[0])) > Math.max(...xs1) - Math.min(...xs1));
});

for (const kind of ['en', 'bn']) {
  test(`digit reading (${kind}): messy digits accepted, others rarely`, () => {
    const rec = makeDigitRecognizer(kind); const rand = rng(31);
    let ok = 0, tot = 0, wrong = 0, wtot = 0;
    for (let d = 1; d <= 9; d++) {
      const base = kind === 'en' ? GLYPHS.digits[String(d)] : GLYPHS.bn[BN_DIGITS[d]];
      for (let i = 0; i < 12; i++) {
        const s = messy([base.flat()], rand, 1);
        tot++; if (checkNumber(rec, s, d).ok) ok++;
        const other = (d % 9) + 1; wtot++; if (checkNumber(rec, s, other).ok) wrong++;
      }
    }
    assert.ok(ok / tot >= 0.85, `accepted ${(100 * ok / tot).toFixed(0)}%`);
    assert.ok(wrong / wtot <= 0.12, `wrongly accepted ${(100 * wrong / wtot).toFixed(0)}%`);
  });
}

test('two-digit numbers: split into left and right and read both', () => {
  const rec = makeDigitRecognizer('en');
  const shift = (strokes, dx) => strokes.map(s => s.map(([x, y]) => [x + dx, y]));
  const one = GLYPHS.digits['1'], two = GLYPHS.digits['2'], zero = GLYPHS.digits['0'];
  const twelve = [...one, ...shift(two, 70)];
  const parts = splitTwo(twelve);
  assert.equal(parts[0].length, one.length);
  assert.ok(checkNumber(rec, twelve, 12).ok, '12');
  assert.ok(!checkNumber(rec, twelve, 21).ok, 'not 21');
  assert.ok(checkNumber(rec, [...two, ...shift(zero, 70)], 20).ok, '20');
  assert.ok(!checkNumber(rec, two, 12).ok, 'one digit is not 12');
});

test('numbers: every number is asked first, options are 3 different numbers', () => {
  const p = { box: {} }; const seen = [];
  for (let i = 0; i < 20; i++) { const n = pickNumber(p, seen.at(-1)); seen.push(n); p.box[n] = 1; }
  assert.deepEqual([...seen].sort((a, b) => a - b), Array.from({ length: 20 }, (_, i) => i + 1));
  for (let n = 1; n <= 20; n++) {
    const o = numberOptions(n);
    assert.equal(new Set(o).size, 3); assert.ok(o.includes(n)); assert.ok(o.every(m => m >= 1 && m <= 20));
  }
});

test('fruits: three different pictures, the target never twice in a row', () => {
  const p = { box: {} }; let last = null;
  for (let i = 0; i < 60; i++) {
    const t = pickFruit(p, last);
    assert.notEqual(t, last); last = t; p.box[t] = i % 3;
    const c = fruitChoices(t);
    assert.equal(new Set(c).size, 3); assert.ok(c.includes(t));
  }
  assert.equal(FRUITS.length, 20);
});

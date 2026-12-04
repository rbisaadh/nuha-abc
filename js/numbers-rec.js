// Reading the numbers she writes (1–20), in English digits or Bangla digits.
// Templates come from the font's centre lines (data/glyphs.js), plus a few
// simple ways children write English digits, each with some messy copies.

import GLYPHS from '../data/glyphs.js';
import { Recognizer, LIMITS } from './recognizer.js';
import { messy, rng } from './templates.js';
import { BN_DIGITS, toBnDigits } from '../data/bangla.js';

// Extra child-style English digits (0–100 box, y down).
const KID = {
  1: [[[[50, 5], [50, 95]]], [[[35, 22], [50, 5], [50, 95]]]],
  4: [[[[60, 5], [15, 65], [80, 65]], [[60, 5], [60, 95]]], [[[20, 5], [20, 55], [80, 55]], [[65, 20], [65, 95]]]],
  7: [[[[15, 8], [85, 8], [40, 95]]]],
  0: [[[[50, 5], [20, 25], [15, 55], [25, 85], [50, 95], [75, 85], [85, 55], [80, 25], [50, 5]]]],
  2: [[[[18, 25], [35, 7], [62, 7], [78, 25], [72, 50], [18, 95], [85, 95]]]],
  9: [[[[75, 30], [60, 8], [35, 8], [22, 28], [35, 48], [65, 45], [75, 30], [75, 95]]]],
  6: [[[[70, 8], [35, 30], [22, 65], [35, 92], [62, 92], [75, 70], [60, 52], [35, 55], [24, 68]]]],
};

export function digitTemplates(kind, copies = 6) {
  const rand = rng(kind === 'en' ? 777 : 999);
  const table = kind === 'en' ? GLYPHS.digits : GLYPHS.bn;
  const digits = kind === 'en' ? '0123456789' : BN_DIGITS;
  const out = [];
  [...digits].forEach((ch, d) => {
    const shapes = [table[ch], ...(kind === 'en' && KID[d] ? KID[d] : [])];
    for (const strokes of shapes) {
      out.push({ letter: String(d), strokes });
      for (let i = 0; i < copies; i++) out.push({ letter: String(d), strokes: messy(strokes, rand, 0.9) });
    }
  });
  return out;
}

export function makeDigitRecognizer(kind) { return new Recognizer(digitTemplates(kind)); }

// Is this one digit? Lenient: the digit is the best match, or a close second.
function checkDigit(rec, strokes, d) {
  const r = rec.rank(strokes);
  if (!r.length || r[0].distance > LIMITS.reject * 1.15) return false;
  if (r[0].letter === d) return true;
  return !!(r[1] && r[1].letter === d && r[1].distance <= LIMITS.reject * 1.15 && r[1].distance - r[0].distance < 0.3);
}

const xRange = s => { const xs = s.map(p => p[0]); return [Math.min(...xs), Math.max(...xs)]; };

// Split her strokes into a left digit and a right digit, at the widest gap.
export function splitTwo(strokes) {
  if (strokes.length < 2) return null;
  const items = strokes.map(s => ({ s, r: xRange(s) })).sort((a, b) => (a.r[0] + a.r[1]) - (b.r[0] + b.r[1]));
  let best = null;
  for (let k = 1; k < items.length; k++) {
    const leftMax = Math.max(...items.slice(0, k).map(i => i.r[1]));
    const rightMin = Math.min(...items.slice(k).map(i => i.r[0]));
    const gap = rightMin - leftMax;
    if (!best || gap > best.gap) best = { gap, k };
  }
  return [items.slice(0, best.k).map(i => i.s), items.slice(best.k).map(i => i.s)];
}

// Did she write the number n (1–20)?
export function checkNumber(rec, strokes, n) {
  const digits = String(n);
  if (!strokes.length) return { ok: false };
  if (digits.length === 1) return { ok: checkDigit(rec, strokes, digits) };
  const parts = splitTwo(strokes);
  if (!parts) return { ok: false };
  return { ok: checkDigit(rec, parts[0], digits[0]) && checkDigit(rec, parts[1], digits[1]), parts };
}

export const showNumber = (n, kind) => (kind === 'en' ? String(n) : toBnDigits(n));

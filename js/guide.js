// Guiding dots: turn a letter's (or shape's) strokes into evenly spaced dots
// for Nuha to trace, and measure how much of them she has covered.

import { BASE_SHAPES } from './templates.js';
import GLYPHS from '../data/glyphs.js';

// Centre lines of a Bangla letter / digit, or of a whole number ("12" → two
// digits side by side). `kind` is 'bn' (Bangla letters and digits) or 'en'.
export function glyphGuide(text, kind = 'bn') {
  const chars = [...String(text)];
  const table = kind === 'en' ? GLYPHS.digits : kind === 'ar' ? GLYPHS.ar : GLYPHS.bn;
  const out = [];
  let x = 0;
  for (const ch of chars) {
    const strokes = table[ch];
    if (!strokes) continue;
    const xs = strokes.flat().map(p => p[0]);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    for (const s of strokes) out.push(s.map(([px, py]) => [px - minX + x, py]));
    x += maxX - minX + 14;
  }
  return out;
}

// Which drawing to use as the dotted guide for each letter: her style is
// capital letters, so use the capital form.
const GUIDE_INDEX = { i: 1, l: 2 };
export function letterGuide(letter) {
  return BASE_SHAPES[letter][GUIDE_INDEX[letter] || 0];
}

// Fit strokes into a w x h area (with a margin) and place a dot every `gap` px.
// Returns [{ x, y, start }] — `start` marks the first dot of each stroke.
export function makeDots(strokes, w, h, { margin = 0.16, gap, oneStart = false } = {}) {
  const pts = strokes.flat();
  const minX = Math.min(...pts.map(p => p[0])), maxX = Math.max(...pts.map(p => p[0]));
  const minY = Math.min(...pts.map(p => p[1])), maxY = Math.max(...pts.map(p => p[1]));
  const sw = Math.max(maxX - minX, 1), sh = Math.max(maxY - minY, 1);
  const scale = Math.min((w * (1 - 2 * margin)) / sw, (h * (1 - 2 * margin)) / sh);
  const ox = w / 2 - ((minX + maxX) / 2) * scale;
  const oy = h / 2 - ((minY + maxY) / 2) * scale;
  const step = gap || Math.max(14, Math.min(w, h) * 0.045);
  const dots = [];
  strokes.forEach((s, si) => {
    const pts2 = s.map(([x, y]) => [ox + x * scale, oy + y * scale]);
    dots.push({ x: pts2[0][0], y: pts2[0][1], start: !oneStart || si === 0, piece: true });
    let carry = 0;
    for (let i = 1; i < pts2.length; i++) {
      const [x0, y0] = pts2[i - 1], [x1, y1] = pts2[i];
      const len = Math.hypot(x1 - x0, y1 - y0);
      let d = step - carry;
      while (d <= len) {
        dots.push({ x: x0 + ((x1 - x0) * d) / len, y: y0 + ((y1 - y0) * d) / len, start: false });
        d += step;
      }
      carry = len - (d - step);
    }
    const last = pts2[pts2.length - 1];
    const prev = dots[dots.length - 1];
    if (Math.hypot(prev.x - last[0], prev.y - last[1]) > step * 0.5) dots.push({ x: last[0], y: last[1], start: false });
  });
  return dots;
}

function inkPoints(strokes, step = 4) {
  const out = [];
  for (const s of strokes) {
    out.push(s[0]);
    for (let i = 1; i < s.length; i++) {
      const [x0, y0] = s[i - 1], [x1, y1] = s[i];
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step));
      for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
    }
  }
  return out;
}

// Which dots are covered by her ink (within `radius` px).
export function coveredDots(strokes, dots, radius) {
  const ink = inkPoints(strokes);
  const r2 = radius * radius;
  return dots.map(d => ink.some(([x, y]) => (x - d.x) ** 2 + (y - d.y) ** 2 <= r2));
}

// A trace is good when most dots are covered and most of her ink is near the
// dots (so scribbling over the whole screen doesn't count).
// strict (for busy shapes like Bangla letters): ink must stay close to the
// line, and not be much longer than the letter itself (no scribbling).
export function traceScore(strokes, dots, radius, strict = false) {
  if (!strokes.length || !dots.length) return { covered: 0, onPath: 0, ok: false };
  const cov = coveredDots(strokes, dots, radius);
  const covered = cov.filter(Boolean).length / dots.length;
  const ink = inkPoints(strokes, 6);
  const near = radius * (strict ? 1.1 : 1.8), n2 = near * near;
  const onPath = ink.filter(([x, y]) => dots.some(d => (x - d.x) ** 2 + (y - d.y) ** 2 <= n2)).length / ink.length;
  if (!strict) return { covered, onPath, ok: covered >= 0.65 && onPath >= 0.6 };
  const len = pts => pts.reduce((a, p, i) => (i && !p.piece ? a + Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : a), 0);
  const inkLen = strokes.reduce((a, s) => a + s.reduce((b, p, i) => (i ? b + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : b), 0), 0);
  const ratio = inkLen / Math.max(1, len(dots));
  return { covered, onPath, ratio, ok: covered >= 0.65 && onPath >= 0.7 && ratio <= 1.8 };
}

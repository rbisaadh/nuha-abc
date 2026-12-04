// Shapes for আকার আঁকি: each has a clean outline (used for the guiding dots,
// the colouring area and the little picture) and a few ways children draw it
// (used to recognize her drawing).

import { Recognizer, LIMITS } from './recognizer.js';
import { messy, rng } from './templates.js';

const poly = (...xy) => { const o = []; for (let i = 0; i < xy.length; i += 2) o.push([xy[i], xy[i + 1]]); return o; };
const close = pts => [...pts, pts[0]];
const ellipse = (cx, cy, rx, ry, n = 48, a0 = -90) => {
  const o = [];
  for (let i = 0; i <= n; i++) { const a = ((a0 + (360 * i) / n) * Math.PI) / 180; o.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
  return o;
};
function starPts(cx, cy, R, r) {
  const o = [];
  for (let i = 0; i < 10; i++) {
    const a = (-90 + i * 36) * Math.PI / 180, rr = i % 2 ? r : R;
    o.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return close(o);
}
function heartPts(n = 60) {
  const o = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    o.push([50 + x * 3, 45 - y * 3]);
  }
  return o;
}
const half = (pts, a, b) => pts.slice(a, b + 1);

export const SHAPES = {
  circle: {
    emoji: '⭕', bn: 'গোল',
    outline: ellipse(50, 50, 50, 50),
    drawings: [[ellipse(50, 50, 50, 50)], [ellipse(50, 50, 58, 46)], [ellipse(50, 50, 46, 56)]],
  },
  square: {
    emoji: '🟥', bn: 'চারকোনা',
    outline: close(poly(0, 0, 100, 0, 100, 100, 0, 100)),
    drawings: [
      [close(poly(0, 0, 100, 0, 100, 100, 0, 100))],
      [poly(0, 0, 100, 0), poly(100, 0, 100, 100), poly(100, 100, 0, 100), poly(0, 100, 0, 0)],
      [poly(0, 0, 0, 100, 100, 100), poly(0, 0, 100, 0, 100, 100)],
    ],
  },
  triangle: {
    emoji: '🔺', bn: 'তিনকোনা',
    outline: close(poly(50, 0, 100, 90, 0, 90)),
    drawings: [
      [close(poly(50, 0, 100, 90, 0, 90))],
      [poly(50, 0, 0, 90), poly(50, 0, 100, 90), poly(0, 90, 100, 90)],
      [close(poly(40, 0, 100, 95, 0, 85))],
    ],
  },
  rectangle: {
    emoji: '▬', bn: 'লম্বা চারকোনা',
    outline: close(poly(0, 0, 170, 0, 170, 90, 0, 90)),
    drawings: [
      [close(poly(0, 0, 170, 0, 170, 90, 0, 90))],
      [close(poly(0, 0, 90, 0, 90, 170, 0, 170))],
      [poly(0, 0, 170, 0), poly(170, 0, 170, 90), poly(170, 90, 0, 90), poly(0, 90, 0, 0)],
      [close(poly(0, 0, 140, 0, 140, 85, 0, 85))],
    ],
  },
  diamond: {
    emoji: '🔷', bn: 'ডায়মন্ড',
    outline: close(poly(50, 0, 95, 65, 50, 130, 5, 65)),
    drawings: [
      [close(poly(50, 0, 95, 65, 50, 130, 5, 65))],
      [close(poly(50, 0, 100, 50, 50, 100, 0, 50))],
      [poly(50, 0, 5, 65, 50, 130), poly(50, 0, 95, 65, 50, 130)],
    ],
  },
  star: {
    emoji: '⭐', bn: 'তারা',
    outline: starPts(50, 52, 50, 21),
    drawings: [
      [starPts(50, 52, 50, 21)],
      [starPts(50, 52, 50, 28)],
      // the "one line" star kids are taught: 5 straight lines
      [poly(20, 100, 50, 0, 80, 100, 0, 38, 100, 38, 20, 100)],
    ],
  },
  heart: {
    emoji: '❤️', bn: 'লাভ',
    outline: heartPts(),
    drawings: [
      [heartPts()],
      [half(heartPts(), 0, 30), half(heartPts(), 30, 60)],
      [poly(50, 95, 5, 35), ellipse(27, 25, 23, 20, 24, 150).slice(0, 20), ellipse(73, 25, 23, 20, 24, 210).slice(0, 20), poly(95, 35, 50, 95)],
    ],
  },
};
export const SHAPE_ORDER = ['circle', 'square', 'triangle', 'rectangle', 'diamond', 'star', 'heart'];

export function shapeTemplates(copies = 4) {
  const rand = rng(777);
  const out = [];
  for (const [name, s] of Object.entries(SHAPES)) {
    for (const strokes of s.drawings) {
      out.push({ letter: name, strokes });
      for (let i = 0; i < copies; i++) out.push({ letter: name, strokes: messy(strokes, rand, 0.9) });
    }
  }
  return out;
}

export function makeShapeRecognizer() { return new Recognizer(shapeTemplates()); }

// Is her drawing this shape? Lenient: the shape just has to be in the top 2.
export function checkShape(rec, strokes, target) {
  const r = rec.rank(strokes);
  if (!r.length || r[0].distance > LIMITS.reject * 1.15) return { ok: false, ranking: r };
  const top = r.slice(0, 2).map(x => x.letter);
  return { ok: top.includes(target), ranking: r };
}

// The outline fitted into a box (x, y, w, h), keeping the shape's proportions.
export function fitOutline(name, x, y, w, h) {
  const pts = SHAPES[name].outline;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const s = Math.min(w / (maxX - minX), h / (maxY - minY));
  const ox = x + (w - (maxX - minX) * s) / 2 - minX * s;
  const oy = y + (h - (maxY - minY) * s) / 2 - minY * s;
  return pts.map(([px, py]) => [ox + px * s, oy + py * s]);
}

// A small SVG picture of a shape.
export function shapeSVG(name, color = '#7b5cff', size = 120) {
  const pts = fitOutline(name, 8, 8, 84, 84).map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}"><polygon points="${pts}" fill="${color}" stroke="#3b2a5c" stroke-width="4" stroke-linejoin="round"/></svg>`;
}

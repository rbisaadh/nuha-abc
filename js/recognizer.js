// Handwriting recognizer based on the $P point-cloud recognizer
// (Vatavu, Anthony & Wobbrock, 2012), written from the published algorithm.
// A drawing is turned into a cloud of N points; stroke order, direction and
// size do not matter, which suits a 4-year-old's writing.
//
// Two changes from plain $P:
//  * every stroke keeps at least one point, so the dot on i / j is not lost;
//  * results are grouped per letter, so capital and small forms of the same
//    letter (A / a) count as the same answer.

export const N = 32;

// strokes: array of strokes, each an array of [x, y]
export function normalize(strokes, minSize = 0) {
  const clean = strokes
    .map(s => s.map(p => [p[0], p[1]]))
    .filter(s => s.length > 0)
    .map(s => (s.length === 1 ? [s[0], [s[0][0] + 0.5, s[0][1] + 0.5]] : s));
  if (!clean.length) return null;

  // Bounding box, so we can reject scribbles that are basically one point.
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of clean) for (const [x, y] of s) {
    if (x < minX) minX = x; if (y < minY) minY = y;
    if (x > maxX) maxX = x; if (y > maxY) maxY = y;
  }
  const size = Math.max(maxX - minX, maxY - minY);
  if (size < Math.max(minSize, 1e-6)) return null;

  const pts = resampleStrokes(clean, N);
  // Uniform scale to unit box, then move centroid to the origin.
  let cx = 0, cy = 0;
  for (const p of pts) { p[0] = (p[0] - minX) / size; p[1] = (p[1] - minY) / size; cx += p[0]; cy += p[1]; }
  cx /= pts.length; cy /= pts.length;
  for (const p of pts) { p[0] -= cx; p[1] -= cy; }
  return pts;
}

function strokeLength(s) {
  let d = 0;
  for (let i = 1; i < s.length; i++) d += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
  return d;
}

// Share n points between strokes in proportion to their length (at least 1 each).
function resampleStrokes(strokes, n) {
  const lens = strokes.map(strokeLength);
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  const counts = lens.map(l => Math.max(1, Math.round((l / total) * n)));
  // Fix rounding so the counts add up to exactly n.
  let diff = n - counts.reduce((a, b) => a + b, 0);
  while (diff !== 0) {
    if (diff > 0) {
      const k = longestPerPoint(lens, counts);
      counts[k]++; diff--;
    } else {
      let k = -1, best = Infinity;
      counts.forEach((c, j) => { if (c > 1 && lens[j] / c < best) { best = lens[j] / c; k = j; } });
      if (k < 0) break;
      counts[k]--; diff++;
    }
  }
  const out = [];
  strokes.forEach((s, i) => out.push(...resampleOne(s, counts[i], lens[i])));
  return out;
}

function longestPerPoint(lens, counts) {
  let k = 0, best = -1;
  lens.forEach((l, j) => { const v = l / counts[j]; if (v > best) { best = v; k = j; } });
  return k;
}

function resampleOne(s, k, len) {
  if (k === 1 || len === 0) {
    // One point: use the stroke's middle (for a dot, that's the dot).
    let x = 0, y = 0;
    for (const p of s) { x += p[0]; y += p[1]; }
    const pts = [[x / s.length, y / s.length]];
    while (pts.length < k) pts.push([pts[0][0], pts[0][1]]);
    return pts;
  }
  const interval = len / (k - 1);
  const out = [[s[0][0], s[0][1]]];
  let D = 0;
  let prev = s[0];
  for (let i = 1; i < s.length; i++) {
    let cur = s[i];
    let d = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
    while (D + d >= interval && out.length < k) {
      const t = (interval - D) / d;
      const q = [prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])];
      out.push(q);
      prev = q;
      d = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
      D = 0;
    }
    D += d;
    prev = cur;
  }
  const last = s[s.length - 1];
  while (out.length < k) out.push([last[0], last[1]]);
  return out;
}

function cloudDistance(a, b, start) {
  const n = a.length;
  const matched = new Uint8Array(n);
  let sum = 0;
  let i = start;
  do {
    let min = Infinity, idx = -1;
    for (let j = 0; j < n; j++) {
      if (matched[j]) continue;
      const dx = a[i][0] - b[j][0], dy = a[i][1] - b[j][1];
      const d = dx * dx + dy * dy;
      if (d < min) { min = d; idx = j; }
    }
    matched[idx] = 1;
    const weight = 1 - ((i - start + n) % n) / n;
    sum += weight * Math.sqrt(min);
    i = (i + 1) % n;
  } while (i !== start);
  return sum;
}

export function greedyMatch(a, b) {
  const n = a.length;
  const step = Math.floor(Math.pow(n, 0.5));
  let min = Infinity;
  for (let i = 0; i < n; i += step) {
    const d1 = cloudDistance(a, b, i);
    const d2 = cloudDistance(b, a, i);
    if (d1 < min) min = d1;
    if (d2 < min) min = d2;
  }
  return min;
}

// How far apart a drawing may be from its best template and still count.
export const LIMITS = {
  reject: 2.1,      // worse than this: "write it once more"
  ambiguous: 0.12,  // if 2nd-best letter is within 12% of the best: ask "which one?"
  quizSecond: 0.35, // in the quiz, the 2nd-best letter also counts if within 35%
  maxInk: 7,        // more ink than 7x the letter's size is a scribble, not a letter
  maxStrokes: 7,
  minSize: 8,       // smaller than this (in drawing units) is just a tap
};

// How much ink compared to the drawing's size. Letters are about 1-4.
export function inkRatio(strokes) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, ink = 0;
  for (const s of strokes) {
    for (const [x, y] of s) {
      if (x < minX) minX = x; if (y < minY) minY = y;
      if (x > maxX) maxX = x; if (y > maxY) maxY = y;
    }
    ink += strokeLength(s);
  }
  const size = Math.max(maxX - minX, maxY - minY);
  return size > 0 ? ink / size : Infinity;
}

// Within `frac` of each other? (with a floor so two perfect matches still count as a tie)
const close = (d1, d2, frac) => d2 - d1 < frac * Math.max(d1, 0.5);

export class Recognizer {
  constructor(templates = []) {
    this.templates = []; // { letter, points, source }
    for (const t of templates) this.add(t.letter, t.strokes, t.source || 'builtin');
  }

  add(letter, strokes, source = 'user') {
    const points = normalize(strokes, 0);
    if (!points) return false;
    this.templates.push({ letter, points, source });
    return true;
  }

  removeSource(source) {
    this.templates = this.templates.filter(t => t.source !== source);
  }

  // Returns letters ranked from best to worst: [{ letter, distance }]
  rank(strokes) {
    if (!strokes.length || strokes.length > LIMITS.maxStrokes || inkRatio(strokes) > LIMITS.maxInk) return [];
    const pts = normalize(strokes, LIMITS.minSize);
    if (!pts) return [];
    const best = new Map();
    for (const t of this.templates) {
      const d = greedyMatch(pts, t.points);
      const cur = best.get(t.letter);
      if (cur === undefined || d < cur) best.set(t.letter, d);
    }
    return [...best.entries()]
      .map(([letter, distance]) => ({ letter, distance }))
      .sort((a, b) => a.distance - b.distance);
  }

  // Free play: what did she write?
  // -> { kind: 'letter', letter } | { kind: 'choose', options: [l1, l2] } | { kind: 'unclear' }
  read(strokes) {
    const r = this.rank(strokes);
    if (!r.length || r[0].distance > LIMITS.reject) return { kind: 'unclear', ranking: r };
    if (r[1] && close(r[0].distance, r[1].distance, LIMITS.ambiguous)) {
      return { kind: 'choose', options: [r[0].letter, r[1].letter], ranking: r };
    }
    return { kind: 'letter', letter: r[0].letter, ranking: r };
  }

  // Quiz: is this (close enough to) the target letter? Forgiving on purpose.
  check(strokes, target) {
    const r = this.rank(strokes);
    if (!r.length || r[0].distance > LIMITS.reject) return { ok: false, unclear: true, ranking: r };
    if (r[0].letter === target) return { ok: true, ranking: r };
    if (r[1] && r[1].letter === target && r[1].distance <= LIMITS.reject &&
        close(r[0].distance, r[1].distance, LIMITS.quizSecond)) {
      return { ok: true, close: true, ranking: r };
    }
    return { ok: false, guess: r[0].letter, ranking: r };
  }
}

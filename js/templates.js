// Built-in letter shapes. Capital letters sit in a box about 60 wide x 100 tall;
// small letters use the same scale (x-height from y=50 to y=100, tall parts start
// at y=0, tails go down to y=140). Size and position don't matter to the
// recognizer, only the shape does.
//
// Every shape is labelled with its lowercase letter, so "A" and "a" both mean a.
// Letters whose capital and small forms have the same shape (C/c, O/o, S/s,
// U/u, V/v, W/w, X/x, Z/z, P/p, K/k) only need one drawing.

const P = (...xy) => { const out = []; for (let i = 0; i < xy.length; i += 2) out.push([xy[i], xy[i + 1]]); return out; };
const arc = (cx, cy, rx, ry, a0, a1, steps = 18) => {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((a0 + (a1 - a0) * (i / steps)) * Math.PI) / 180;
    out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return out;
};
const S = (...parts) => parts.flat();
// Mirror image (young children often write S and Z backwards).
const mirror = strokes => strokes.map(st => st.map(([x, y]) => [-x, y]));

// Angles: 0 = right, 90 = down, 180 = left, 270 / -90 = up (screen coordinates).
const SHAPES = {
  a: [
    [P(0, 100, 30, 0, 60, 100), P(12, 60, 48, 60)],                    // A
    [P(0, 100, 22, 0, 38, 0, 60, 100), P(10, 60, 50, 60)],             // A, flat top
    [P(0, 100, 30, 0, 60, 100), P(18, 40, 42, 40)],                    // A, high bar
    [P(0, 100, 30, 0, 60, 100), P(14, 78, 46, 78)],                    // A, low bar
    [P(0, 100, 30, 0, 60, 100)],                                       // A, no bar (tent)
    [P(5, 100, 30, 0, 50, 100), P(0, 55, 60, 60)],                     // A, bar sticking out
    [arc(25, 75, 25, 25, 0, 360), P(50, 50, 50, 100)],                 // a
    [S(arc(25, 75, 25, 25, -10, -370), P(50, 52, 50, 100))],           // a, one stroke
  ],
  b: [
    [P(0, 0, 0, 100), S(P(0, 0, 25, 0), arc(25, 25, 22, 25, -90, 90), P(25, 50, 0, 50)),
      S(P(0, 50, 30, 50), arc(30, 75, 25, 25, -90, 90), P(30, 100, 0, 100))], // B
    [P(0, 0, 0, 100), arc(0, 25, 30, 25, -90, 90), arc(0, 75, 36, 25, -90, 90)], // B, round bumps
    [P(0, 0, 0, 100), arc(25, 75, 25, 25, 180, 540)],                  // b
  ],
  c: [
    [arc(50, 50, 45, 50, -40, -320)],
    [arc(50, 50, 50, 50, -55, -305)],
  ],
  d: [
    [P(0, 0, 0, 100), S(P(0, 0, 15, 0), arc(15, 50, 45, 50, -90, 90), P(15, 100, 0, 100))], // D
    [P(0, 0, 0, 100), arc(0, 50, 55, 50, -90, 90)],                    // D, one curve
    [arc(25, 75, 25, 25, 0, 360), P(50, 0, 50, 100)],                  // d
  ],
  e: [
    [P(55, 0, 0, 0, 0, 100, 55, 100), P(0, 50, 40, 50)],               // E
    [P(0, 0, 0, 100), P(0, 0, 55, 0), P(0, 50, 45, 50), P(0, 100, 55, 100), P(0, 25, 0, 75)], // E, 4 strokes
    [S(P(5, 75, 55, 75), arc(30, 75, 25, 25, 0, -320))],               // e
  ],
  f: [
    [P(55, 0, 0, 0, 0, 100), P(0, 50, 40, 50)],                        // F
    [S(arc(40, 15, 15, 15, -20, -180), P(25, 15, 25, 100)), P(8, 50, 45, 50)], // f
  ],
  g: [
    [S(arc(50, 50, 45, 50, -40, -360), P(95, 50, 60, 50))],            // G
    [arc(50, 50, 45, 50, -40, -330), P(55, 55, 95, 55, 95, 95)],       // G with bar
    [arc(25, 75, 25, 25, 0, 360), S(P(50, 50, 50, 125), arc(28, 125, 22, 15, 0, 180))], // g
  ],
  h: [
    [P(0, 0, 0, 100), P(60, 0, 60, 100), P(0, 50, 60, 50)],            // H
    [P(0, 0, 0, 100), S(P(0, 70), arc(22, 70, 22, 20, 180, 360), P(44, 70, 44, 100))], // h
  ],
  i: [
    [P(0, 0, 0, 100)],                                                 // I (same as l)
    [P(-20, 0, 20, 0), P(0, 0, 0, 100), P(-20, 100, 20, 100)],         // I with bars
    [P(20, 50, 20, 100), P(20, 28, 21, 29)],                           // i
  ],
  j: [
    [S(P(50, 0, 50, 70), arc(28, 70, 22, 28, 0, 180))],                // J
    [P(25, 0, 75, 0), S(P(50, 0, 50, 70), arc(28, 70, 22, 28, 0, 180))], // J with top bar
    [S(P(30, 50, 30, 125), arc(15, 125, 15, 15, 0, 180)), P(30, 28, 31, 29)], // j
  ],
  k: [
    [P(0, 0, 0, 100), P(50, 0, 0, 55, 50, 100)],                       // K
    [P(0, 0, 0, 100), P(50, 0, 0, 50), P(18, 35, 55, 100)],            // K, arms apart
    [P(0, 0, 0, 100), P(40, 50, 0, 78), P(12, 70, 40, 100)],           // k
  ],
  l: [
    [P(0, 0, 0, 100)],                                                 // l (same as I)
    [S(P(0, 0, 0, 90), arc(10, 90, 10, 10, 180, 60))],                 // l with a tail
    [P(0, 0, 0, 100, 50, 100)],                                        // L
  ],
  m: [
    [P(0, 100, 0, 0, 30, 60, 60, 0, 60, 100)],                         // M
    [P(0, 100, 8, 0, 30, 70, 52, 0, 60, 100)],                         // M, slanted
    [P(0, 100, 0, 0, 30, 100, 60, 0, 60, 100)],                        // M, deep middle
    [P(0, 100, 0, 0, 45, 70, 90, 0, 90, 100)],                         // M, wide
    [P(0, 100, 15, 0, 30, 90, 45, 0, 60, 100)],                        // M, slanted legs
    [P(0, 100, 0, 0), P(0, 0, 30, 60), P(30, 60, 60, 0), P(60, 0, 60, 100)], // M, 4 strokes
    [P(0, 50, 0, 100), S(P(0, 65), arc(15, 65, 15, 15, 180, 360), P(30, 65, 30, 100)),
      S(P(30, 65), arc(45, 65, 15, 15, 180, 360), P(60, 65, 60, 100))], // m
  ],
  n: [
    [P(0, 100, 0, 0, 50, 100, 50, 0)],                                 // N
    [P(0, 50, 0, 100), S(P(0, 70), arc(22, 70, 22, 20, 180, 360), P(44, 70, 44, 100))], // n
  ],
  o: [
    [arc(35, 50, 35, 50, -90, 270)],
    [arc(45, 50, 45, 50, -90, 270)],
  ],
  p: [
    [P(0, 0, 0, 100), S(P(0, 0, 20, 0), arc(20, 25, 25, 25, -90, 90), P(20, 50, 0, 50))], // P
    [P(0, 0, 0, 100), arc(0, 25, 35, 25, -90, 90)],                    // P, round
    [P(0, 50, 0, 140), arc(25, 75, 25, 25, 180, 540)],                 // p
  ],
  q: [
    [arc(35, 50, 35, 50, -90, 270), P(45, 70, 80, 105)],               // Q
    [arc(35, 50, 35, 50, -90, 270), P(30, 65, 75, 110)],               // Q, long tail
    [arc(25, 75, 25, 25, 0, 360), P(50, 50, 50, 140)],                 // q
    [arc(25, 75, 25, 25, 0, 360), P(50, 50, 50, 140, 62, 128)],        // q with flick
  ],
  r: [
    [P(0, 0, 0, 100), S(P(0, 0, 20, 0), arc(20, 25, 25, 25, -90, 90), P(20, 50, 0, 50)), P(15, 50, 50, 100)], // R
    [P(0, 0, 0, 100), S(arc(0, 25, 35, 25, -90, 90), P(0, 50, 45, 100))], // R, one stroke
    [P(0, 50, 0, 100), S(P(0, 70), arc(20, 70, 20, 18, 180, 320))],    // r
  ],
  s: [
    [S(arc(30, 25, 28, 25, -20, -270), arc(30, 75, 28, 25, -90, 160))],
    [S(arc(30, 25, 25, 25, -10, -270), arc(30, 75, 30, 25, -90, 150))],
    mirror([S(arc(30, 25, 28, 25, -20, -270), arc(30, 75, 28, 25, -90, 160))]), // backwards S
    [P(55, 5, 5, 5, 5, 50, 55, 50, 55, 95, 5, 95)],                    // square S
    [S(arc(30, 22, 30, 22, 0, -270), arc(30, 72, 34, 28, -90, 170))], // big curly S
    [S(arc(30, 25, 22, 25, -30, -260), arc(34, 75, 22, 25, -100, 140))], // thin S
  ],
  t: [
    [P(0, 0, 60, 0), P(30, 0, 30, 100)],                               // T
    [S(P(20, 10, 20, 88), arc(32, 88, 12, 12, 180, 60)), P(0, 40, 40, 40)], // t
    [P(20, 0, 20, 100), P(0, 35, 40, 35)],                             // t, plain cross
  ],
  u: [
    [S(P(0, 0, 0, 65), arc(30, 65, 30, 35, 180, 0), P(60, 65, 60, 0))], // U
    [S(P(0, 50, 0, 80), arc(22, 80, 22, 20, 180, 0), P(44, 80, 44, 50)), P(44, 50, 44, 100)], // u
  ],
  v: [
    [P(0, 0, 30, 100, 60, 0)],
  ],
  w: [
    [P(0, 0, 15, 100, 30, 30, 45, 100, 60, 0)],
    [P(0, 0, 15, 100, 30, 0, 45, 100, 60, 0)],
  ],
  x: [
    [P(0, 0, 60, 100), P(60, 0, 0, 100)],
    [P(0, 0, 50, 100), P(55, 10, 5, 80)],                              // crossing high
    [P(10, 0, 40, 100), P(40, 0, 10, 100)],                            // narrow X
    [P(0, 20, 70, 90), P(60, 0, 10, 100)],                             // tilted X
  ],
  y: [
    [P(0, 0, 30, 50), P(60, 0, 30, 50, 30, 100)],                      // Y
    [P(0, 50, 25, 100), P(50, 50, 10, 140)],                           // y
    [S(P(0, 50, 0, 75), arc(20, 75, 20, 20, 180, 0), P(40, 75, 40, 50)),
      S(P(40, 50, 40, 125), arc(22, 125, 18, 15, 0, 180))],            // y, round
  ],
  z: [
    [P(0, 0, 60, 0, 0, 100, 60, 100)],
    [P(0, 0, 60, 0, 0, 100, 60, 100), P(10, 50, 50, 50)],             // crossed z
    mirror([P(0, 0, 60, 0, 0, 100, 60, 100)]),                         // backwards Z
    [P(0, 0, 60, 0, 0, 100, 60, 85)],                                  // slanted bottom
    [P(0, 10, 60, 0, 5, 100, 60, 100)],                                // wobbly top
  ],
};

// Simple seeded random numbers, so the same copies are made every time.
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// Make a wobbly copy of a shape, the way a young child might draw it:
// tilted, stretched, slanted, with shaky lines and strokes that don't quite meet.
export function messy(strokes, rand, amount = 1) {
  const rot = (rand() - 0.5) * 0.4 * amount;           // up to about ±11°
  const sx = 1 + (rand() - 0.5) * 0.35 * amount;
  const sy = 1 + (rand() - 0.5) * 0.35 * amount;
  const shear = (rand() - 0.5) * 0.3 * amount;
  const cos = Math.cos(rot), sin = Math.sin(rot);
  return strokes.map(stroke => {
    const ox = (rand() - 0.5) * 10 * amount, oy = (rand() - 0.5) * 10 * amount;
    const phase = rand() * 6.28, freq = 0.05 + rand() * 0.08;
    return densify(stroke).map(([x, y], i) => {
      const wob = Math.sin(i * freq * 6 + phase) * 2.5 * amount;
      let X = x * sx + y * shear, Y = y * sy;
      X += ox + wob + (rand() - 0.5) * 2 * amount;
      Y += oy + (rand() - 0.5) * 2 * amount;
      return [X * cos - Y * sin, X * sin + Y * cos];
    });
  });
}

function densify(stroke, stepLen = 4) {
  const out = [stroke[0]];
  for (let i = 1; i < stroke.length; i++) {
    const [x0, y0] = stroke[i - 1], [x1, y1] = stroke[i];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / stepLen));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

export const BASE_SHAPES = SHAPES;

// The built-in template list: each clean shape plus a few messy copies.
export function builtinTemplates(copies = 4) {
  const rand = rng(12345);
  const out = [];
  for (const [letter, shapes] of Object.entries(SHAPES)) {
    for (const strokes of shapes) {
      out.push({ letter, strokes });
      for (let i = 0; i < copies; i++) out.push({ letter, strokes: messy(strokes, rand, 0.8) });
    }
  }
  return out;
}

// Makes data/glyphs.js: the centre line of each Bangla letter and each digit,
// used for the guiding dots. Each character is drawn big with the app's own
// font (fonts/), thinned down to a 1-pixel line, and walked into polylines.
//
// Usage: node tools/make-glyph-guides.mjs   (needs Playwright's Chromium)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { BANGLA, BN_DIGITS } from '../data/bangla.js';
import { ARABIC } from '../data/arabic.js';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = new URL('..', import.meta.url);
const b64 = f => readFileSync(new URL(f, ROOT)).toString('base64');

const jobs = [
  ...BANGLA.map(x => ({ ch: x.ch, font: 'BN' })),
  ...[...BN_DIGITS].map(ch => ({ ch, font: 'BN' })),
  ...'0123456789'.split('').map(ch => ({ ch, font: 'DIG' })),
  ...ARABIC.map(x => ({ ch: x.ch, font: 'AR' })),
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<style>
@font-face { font-family: BN; src: url(data:font/woff2;base64,${b64('fonts/bengali-500.woff2')}) format('woff2'); }
@font-face { font-family: DIG; src: url(data:font/woff2;base64,${b64('fonts/nunito-700.woff2')}) format('woff2'); }
@font-face { font-family: AR; src: url(data:font/woff2;base64,${b64('fonts/arabic-500.woff2')}) format('woff2'); }
</style><span style="font-family:BN">অ</span><span style="font-family:DIG">1</span><span style="font-family:AR">ب</span>`);
await page.evaluate(() => document.fonts.ready);

const out = await page.evaluate(jobs => {
  const S = 320, FS = 220;
  const cv = document.createElement('canvas'); cv.width = cv.height = S;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const result = {};
  for (const { ch, font } of jobs) {
    ctx.clearRect(0, 0, S, S);
    ctx.font = `${FS}px ${font}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#000';
    const base = font === 'BN' ? S * 0.66 : font === 'AR' ? S * 0.6 : S * 0.78;
    ctx.fillText(ch, S / 2, base);
    const d = ctx.getImageData(0, 0, S, S).data;
    const g = new Uint8Array(S * S);
    for (let i = 0; i < S * S; i++) g[i] = d[i * 4 + 3] > 110 ? 1 : 0;
    // Separate blobs of ink (to bring back dots that thinning removes).
    const comp = new Int32Array(S * S).fill(-1), blobs = [];
    for (let i = 0; i < S * S; i++) {
      if (!g[i] || comp[i] >= 0) continue;
      const id = blobs.length, stack = [i], px = [];
      comp[i] = id;
      while (stack.length) {
        const j = stack.pop(); px.push(j);
        const x = j % S, y = (j / S) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const k = (y + dy) * S + x + dx;
          if (x + dx >= 0 && x + dx < S && y + dy >= 0 && y + dy < S && g[k] && comp[k] < 0) { comp[k] = id; stack.push(k); }
        }
      }
      blobs.push(px);
    }
    // Zhang–Suen thinning
    const at = (x, y) => (x < 0 || y < 0 || x >= S || y >= S ? 0 : g[y * S + x]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const pass of [0, 1]) {
        const del = [];
        for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
          if (!g[y * S + x]) continue;
          const p = [at(x, y - 1), at(x + 1, y - 1), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1), at(x - 1, y + 1), at(x - 1, y), at(x - 1, y - 1)];
          const B = p.reduce((a, b) => a + b, 0);
          if (B < 2 || B > 6) continue;
          let A = 0; for (let k = 0; k < 8; k++) if (!p[k] && p[(k + 1) % 8]) A++;
          if (A !== 1) continue;
          if (pass === 0 ? (p[0] * p[2] * p[4] || p[2] * p[4] * p[6]) : (p[0] * p[2] * p[6] || p[0] * p[4] * p[6])) continue;
          del.push(y * S + x);
        }
        for (const i of del) g[i] = 0;
        if (del.length) changed = true;
      }
    }
    // Walk the skeleton into paths between end points / junctions.
    const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    const nb = i => { const x = i % S, y = (i / S) | 0; return N8.map(([dx, dy]) => (y + dy) * S + x + dx).filter(j => at(j % S, (j / S) | 0)); };
    const deg = i => nb(i).length;
    const used = new Set();
    const key = (a, b) => (a < b ? a * S * S + b : b * S * S + a);
    const paths = [];
    const walk = (a, b) => {
      const path = [a, b]; used.add(key(a, b));
      let prev = a, cur = b;
      while (deg(cur) === 2) {
        const nx = nb(cur).find(j => j !== prev && !used.has(key(cur, j)));
        if (nx === undefined) break;
        used.add(key(cur, nx)); path.push(nx); prev = cur; cur = nx;
      }
      return path;
    };
    const pix = []; for (let i = 0; i < S * S; i++) if (g[i]) pix.push(i);
    for (const i of pix) if (deg(i) !== 2) for (const j of nb(i)) if (!used.has(key(i, j))) paths.push(walk(i, j));
    for (const i of pix) for (const j of nb(i)) if (!used.has(key(i, j))) paths.push(walk(i, j)); // loops
    let polys = paths.map(p => p.map(i => [i % S, (i / S) | 0]));
    const len = p => p.reduce((s, q, k) => (k ? s + Math.hypot(q[0] - p[k - 1][0], q[1] - p[k - 1][1]) : 0), 0);
    // Join paths that meet, keeping direction as straight as possible.
    const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= 2.9;
    const dir = (p, atEnd) => { const n = p.length, k = Math.min(6, n - 1); return atEnd ? [p[n - 1][0] - p[n - 1 - k][0], p[n - 1][1] - p[n - 1 - k][1]] : [p[0][0] - p[k][0], p[0][1] - p[k][1]]; };
    const cosang = (u, v) => (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) + 1e-9);
    // Drop tiny spurs (an end that leads nowhere, very short).
    const ends = p => [p[0], p[p.length - 1]];
    const touches = (pt, self) => polys.some(q => q !== self && ends(q).some(e => near(e, pt)) || q !== self && q.some(e => near(e, pt)));
    polys = polys.filter(p => len(p) > 14 || (touches(p[0], p) && touches(p[p.length - 1], p) && len(p) > 3));
    let joined = true;
    while (joined) {
      joined = false;
      outer: for (const p of polys) {
        for (const q of polys) {
          if (q === p) continue;
          for (const [qr, qa] of [[false, q[0]], [true, q[q.length - 1]]]) {
            if (!near(p[p.length - 1], qa)) continue;
            const qq = qr ? q.slice().reverse() : q;
            if (cosang(dir(p, true), [-dir(qq, false)[0], -dir(qq, false)[1]]) < 0.3) continue;
            p.push(...qq.slice(1)); polys.splice(polys.indexOf(q), 1); joined = true; break outer;
          }
        }
      }
    }
    // Simplify (Ramer–Douglas–Peucker) and convert to 0–100 units of the font size.
    const rdp = (p, eps) => {
      if (p.length < 3) return p;
      const [a, b] = [p[0], p[p.length - 1]];
      let best = 0, bi = 0;
      for (let k = 1; k < p.length - 1; k++) {
        const d = Math.abs((b[1] - a[1]) * p[k][0] - (b[0] - a[0]) * p[k][1] + b[0] * a[1] - b[1] * a[0]) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
        if (d > best) { best = d; bi = k; }
      }
      return best > eps ? [...rdp(p.slice(0, bi + 1), eps).slice(0, -1), ...rdp(p.slice(bi), eps)] : [a, b];
    };
    polys = polys.map(p => rdp(p, 1.2)).filter(p => len(p) > 6);
    // A blob with no line through it (a dot, like the dots of ب ت ث or the
    // dot under ড়): add it as a short dab across its middle.
    blobs.forEach((px, id) => {
      if (px.length < 150) return; // specks, and the small dots of the ◌ the font draws around a lone mark
      if (polys.some(p => p.some(([x, y]) => comp[y * S + x] === id || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => comp[(y + dy) * S + x + dx] === id)))) return;
      const xs = px.map(j => j % S), ys = px.map(j => (j / S) | 0);
      const cx = xs.reduce((a, b) => a + b) / xs.length, cy = ys.reduce((a, b) => a + b) / ys.length;
      const w = Math.max(4, (Math.max(...xs) - Math.min(...xs)) / 2 - 2);
      polys.push([[Math.round(cx - w), Math.round(cy)], [Math.round(cx + w), Math.round(cy)]]);
    });
    // Start with the stroke whose end is nearest the top-left (where she'd begin).
    // (Arabic is written right to left: there, start at the top-right.)
    const sx = font === 'AR' ? -1 : 1;
    polys.forEach((p, k) => { if (sx * p[p.length - 1][0] + p[p.length - 1][1] < sx * p[0][0] + p[0][1]) polys[k] = p.reverse(); });
    polys.sort((p, q) => (sx * p[0][0] + p[0][1] * 1.5) - (sx * q[0][0] + q[0][1] * 1.5));
    const u = v => Math.round(((v - S / 2) / FS) * 1000 + 500) / 10;
    result[ch] = polys.map(p => p.map(([x, y]) => [u(x), u(y)]));
  }
  return result;
}, jobs);
await browser.close();

const glyphs = { bn: {}, digits: {}, ar: {} };
for (const { ch, font } of jobs) ({ DIG: glyphs.digits, AR: glyphs.ar, BN: glyphs.bn })[font][ch] = out[ch];
writeFileSync(new URL('data/glyphs.js', ROOT), `// Made by tools/make-glyph-guides.mjs — do not edit by hand.\nexport default ${JSON.stringify(glyphs)};\n`);
for (const { ch } of jobs) process.stdout.write(`${ch}:${out[ch].length} `);
console.log('\nwrote data/glyphs.js');

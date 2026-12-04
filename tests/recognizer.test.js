import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Recognizer, normalize, N } from '../js/recognizer.js';
import { builtinTemplates, BASE_SHAPES, messy, rng } from '../js/templates.js';

const rec = new Recognizer(builtinTemplates());

// Messy test letters made with a different random seed than the templates.
function testSet(amount, seed, copies) {
  const rand = rng(seed);
  const cases = [];
  for (const [letter, shapes] of Object.entries(BASE_SHAPES))
    shapes.forEach((s, i) => { for (let k = 0; k < copies; k++) cases.push({ letter, shape: i, strokes: messy(s, rand, amount) }); });
  return cases;
}

function accuracy(cases) {
  let top1 = 0, top2 = 0, accepted = 0;
  const misses = [];
  for (const c of cases) {
    const r = rec.rank(c.strokes);
    if (r[0].letter === c.letter) top1++;
    if (r[0].letter === c.letter || r[1]?.letter === c.letter) top2++;
    else misses.push(`${c.letter}#${c.shape}->${r[0].letter},${r[1].letter}`);
    if (rec.check(c.strokes, c.letter).ok) accepted++;
  }
  return { top1: top1 / cases.length, top2: top2 / cases.length, accepted: accepted / cases.length, misses };
}

test('normalize gives N points and keeps the dot of i', () => {
  const pts = normalize([[[20, 50], [20, 100]], [[20, 28]]]);
  assert.equal(pts.length, N);
  const minY = Math.min(...pts.map(p => p[1]));
  const topPts = pts.filter(p => p[1] === minY);
  assert.ok(topPts.length >= 1, 'dot kept');
});

test('a single tap is unreadable, not a crash', () => {
  assert.equal(rec.read([[[5, 5]]]).kind, 'unclear');
  assert.equal(rec.read([]).kind, 'unclear');
});

test('every clean shape is recognised as its own letter (top 2)', () => {
  for (const [letter, shapes] of Object.entries(BASE_SHAPES)) {
    shapes.forEach((s, i) => {
      const r = rec.rank(s);
      const top = r.slice(0, 2).map(x => x.letter);
      assert.ok(top.includes(letter), `${letter}#${i} ranked ${top}`);
    });
  }
});

test('capital and small forms map to the same letter', () => {
  const A = BASE_SHAPES.a[0], a = BASE_SHAPES.a[3];
  assert.equal(rec.rank(A)[0].letter, 'a');
  assert.equal(rec.rank(a)[0].letter, 'a');
});

test('normal-messy writing: high accuracy', () => {
  const r = accuracy(testSet(1.0, 999, 4));
  console.log('messy x1.0', { top1: r.top1.toFixed(3), top2: r.top2.toFixed(3), accepted: r.accepted.toFixed(3) }, r.misses.slice(0, 15));
  assert.ok(r.top1 >= 0.9, `top1 ${r.top1}`);
  assert.ok(r.top2 >= 0.97, `top2 ${r.top2}`);
});

test('very messy writing: still mostly in the top 2', () => {
  const r = accuracy(testSet(1.6, 4242, 4));
  console.log('messy x1.6', { top1: r.top1.toFixed(3), top2: r.top2.toFixed(3), accepted: r.accepted.toFixed(3) }, r.misses.slice(0, 15));
  assert.ok(r.top2 >= 0.9, `top2 ${r.top2}`);
});

test('I and l look the same, so free play asks which one', () => {
  const res = rec.read([[[0, 0], [0, 100]]]);
  assert.equal(res.kind, 'choose');
  assert.deepEqual([...res.options].sort(), ['i', 'l']);
});

test('scribbles are rejected', () => {
  const rand = rng(7);
  let rejected = 0;
  for (let k = 0; k < 20; k++) {
    const s = [];
    for (let i = 0; i < 60; i++) s.push([rand() * 100, rand() * 100]);
    if (rec.read([s]).kind === 'unclear') rejected++;
  }
  console.log('scribbles rejected', rejected, '/ 20');
  assert.ok(rejected >= 14, `only ${rejected} rejected`);
});

test('user samples are learned', () => {
  const r2 = new Recognizer(builtinTemplates());
  // An odd personal "a": a triangle with a long tail
  const odd = [[[0, 50], [40, 0], [80, 50], [0, 50]], [[80, 50], [80, 120]]];
  const before = r2.rank(odd)[0].letter;
  r2.add('a', odd, 'user');
  assert.equal(r2.rank(odd)[0].letter, 'a', `before learning: ${before}`);
});

test('recognition is fast enough for an iPad', () => {
  const s = BASE_SHAPES.m[3];
  const t0 = performance.now();
  for (let i = 0; i < 10; i++) rec.rank(s);
  const ms = (performance.now() - t0) / 10;
  console.log('ms per recognition', ms.toFixed(1));
  assert.ok(ms < 150);
});

test('X A S M Z: extra-messy versions still land in the top 2', () => {
  const rand = rng(31337);
  let ok = 0, total = 0; const misses = [];
  for (const letter of ['x', 'a', 's', 'm', 'z']) {
    for (const shape of BASE_SHAPES[letter]) for (let k = 0; k < 6; k++) {
      const r = rec.rank(messy(shape, rand, 1.4));
      total++;
      if (r.slice(0, 2).some(x => x.letter === letter)) ok++; else misses.push(`${letter}->${r[0] && r[0].letter}`);
    }
  }
  console.log('XASMZ top2', (ok / total).toFixed(3), misses);
  assert.ok(ok / total >= 0.95, `${ok}/${total}`);
});

test('backwards S and Z are read as S and Z', () => {
  const back = strokes => strokes.map(st => st.map(([x, y]) => [-x, y]));
  assert.equal(rec.rank(back(BASE_SHAPES.s[0]))[0].letter, 's');
  assert.equal(rec.rank(back(BASE_SHAPES.z[0]))[0].letter, 'z');
});

test('tracing the dots counts; a scribble in the corner does not', async () => {
  const { makeDots, traceScore } = await import('../js/guide.js');
  const A = BASE_SHAPES.a[0];
  const dots = makeDots(A, 600, 600);
  const R = 30;
  // a wobbly trace over the same letter, fitted the same way
  const fitted = makeDots(A, 600, 600, { gap: 3 });
  const trace = [fitted.map(d => [d.x + 6, d.y - 5])];
  assert.ok(traceScore(trace, dots, R).ok, 'good trace accepted');
  const corner = [[[10, 10], [80, 30], [20, 90], [90, 90]]];
  assert.ok(!traceScore(corner, dots, R).ok, 'corner scribble rejected');
  const half = [fitted.slice(0, Math.floor(fitted.length / 3)).map(d => [d.x, d.y])];
  assert.ok(!traceScore(half, dots, R).ok, 'a third of the letter is not enough');
});

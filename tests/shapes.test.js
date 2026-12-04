import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeShapeRecognizer, checkShape, SHAPES, SHAPE_ORDER } from '../js/shapes.js';
import { messy, rng } from '../js/templates.js';

const rec = makeShapeRecognizer();

test('every shape is recognised, including messy versions', () => {
  const rand = rng(55);
  let ok = 0, total = 0; const misses = [];
  for (const name of SHAPE_ORDER) for (const d of SHAPES[name].drawings) for (let k = 0; k < 6; k++) {
    const res = checkShape(rec, messy(d, rand, 1.2), name);
    total++; if (res.ok) ok++; else misses.push(`${name}->${res.ranking[0] && res.ranking[0].letter}`);
  }
  console.log('shapes accepted', (ok / total).toFixed(3), misses);
  assert.ok(ok / total >= 0.95, `${ok}/${total}`);
});

test('square, rectangle and diamond are told apart (top choice)', () => {
  for (const name of ['square', 'rectangle', 'diamond', 'circle', 'triangle', 'star', 'heart']) {
    assert.equal(rec.rank(SHAPES[name].drawings[0])[0].letter, name, name);
  }
});

test('a triangle is not accepted as a circle', () => {
  assert.equal(checkShape(rec, SHAPES.triangle.drawings[0], 'circle').ok, false);
  assert.equal(checkShape(rec, SHAPES.star.drawings[0], 'square').ok, false);
});

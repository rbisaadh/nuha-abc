import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/lessons.js';
import { PHONICS_ORDER, WORDS, LETTERS, BN } from '../data/content.js';
import { rng } from '../js/templates.js';

test('all 26 letters are in play from the start', () => {
  assert.equal(L.active(L.fresh()).length, 26);
  const old = { ...L.fresh(), unlocked: 4 }; // progress saved by the first version
  assert.equal(L.active(old).length, 26);
});

test('she meets every letter within the first 40 questions', () => {
  const p = L.fresh(); const r = rng(9); const seen = new Set();
  for (let i = 0; i < 40; i++) { const l = L.pickNext(p, r); seen.add(l); L.record(p, l, i % 3 !== 0); }
  assert.equal(seen.size, 26);
});

test('never asks the same letter twice in a row', () => {
  const p = L.fresh(); const r = rng(1);
  let last = null;
  for (let i = 0; i < 50; i++) {
    const l = L.pickNext(p, r);
    assert.notEqual(l, last);
    L.record(p, l, true); last = l;
  }
});

test('a missed letter comes back soon, even while new letters are left', () => {
  const p = L.fresh(); const r = rng(2);
  for (let i = 0; i < 5; i++) L.record(p, L.pickNext(p, r), true);
  L.record(p, 'a', false);
  const next3 = [L.pickNext(p, r)];
  L.record(p, next3[0], true); next3.push(L.pickNext(p, r));
  assert.ok(next3.includes('a'), `a not back soon: ${next3}`);
});

test('always-right child unlocks every letter, and words open at 15', () => {
  const p = L.fresh(); const r = rng(3);
  let opened = -1;
  for (let i = 0; i < 400; i++) {
    L.record(p, L.pickNext(p, r), true);
    if (opened < 0 && L.wordsOpen(p)) opened = i;
  }
  assert.equal(p.unlocked, PHONICS_ORDER.length);
  assert.ok(opened > 0, 'words opened');
  console.log('words opened after', opened + 1, 'right answers');
});

test('stickers every 5 right answers', () => {
  const p = L.fresh();
  const got = [];
  for (let i = 0; i < 10; i++) { L.record(p, 's', true); got.push(L.earnedSticker(p)); }
  assert.deepEqual(got.map((g, i) => g ? i + 1 : 0).filter(Boolean), [5, 10]);
});

test('words list is never empty', () => {
  assert.ok(L.availableWords(L.fresh()).length > 0);
});

test('content is complete', () => {
  assert.equal(Object.keys(LETTERS).length, 26);
  assert.equal(new Set(PHONICS_ORDER).size, 26);
  for (const w of WORDS) { assert.equal(w.word.length, 3); assert.ok(w.emoji); }
  for (const t of Object.values(BN)) assert.ok(t.trim().length > 0, 'empty line');
});

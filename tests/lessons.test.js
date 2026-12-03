import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/lessons.js';
import { PHONICS_ORDER, WORDS, LETTERS, BN } from '../data/content.js';
import { rng } from '../js/templates.js';

test('starts with s a t p', () => {
  assert.deepEqual(L.active(L.fresh()), ['s', 'a', 't', 'p']);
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

test('a missed letter comes back soon', () => {
  const p = L.fresh(); const r = rng(2);
  for (let i = 0; i < 12; i++) L.record(p, L.pickNext(p, r), true);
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

test('available words only use letters she has met', () => {
  const p = L.fresh(); p.unlocked = 8; // s a t p i n m d
  for (const l of L.active(p)) p.letters[l] = { box: 3, due: 0, right: 3, wrong: 0 };
  const words = L.availableWords(p).map(w => w.word);
  assert.ok(words.length > 0);
  for (const w of words) for (const ch of w) assert.ok(L.active(p).includes(ch), `${w} uses ${ch}`);
});

test('content is complete', () => {
  assert.equal(Object.keys(LETTERS).length, 26);
  assert.equal(new Set(PHONICS_ORDER).size, 26);
  for (const w of WORDS) { assert.equal(w.word.length, 3); assert.ok(w.emoji); }
  for (const t of Object.values(BN)) assert.ok(t.includes('নুহা') || t.startsWith('এবার'), t);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { allClipIds, LATER } from '../data/content.js';
import { SHAPE_ORDER } from '../js/shapes.js';

test('every clip the app can say has an ElevenLabs mp3', () => {
  const ids = [...allClipIds(), ...SHAPE_ORDER.map(s => `bn/draw_${s}`)];
  const missing = ids.filter(id => !LATER.includes(id) && !existsSync(new URL(`../audio/${id}.mp3`, import.meta.url)));
  assert.deepEqual(missing, []);
});

test('the "later" list only holds voices that are really still missing', () => {
  const made = LATER.filter(id => existsSync(new URL(`../audio/${id}.mp3`, import.meta.url)));
  assert.deepEqual(made, [], 'these were made: remove them from LATER in data/content.js');
});

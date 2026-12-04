import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { allClipIds } from '../data/content.js';
import { SHAPE_ORDER } from '../js/shapes.js';

test('every clip the app can say has an ElevenLabs mp3', () => {
  const ids = [...allClipIds(), ...SHAPE_ORDER.map(s => `bn/draw_${s}`)];
  const missing = ids.filter(id => !existsSync(new URL(`../audio/${id}.mp3`, import.meta.url)));
  assert.deepEqual(missing, []);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playBuffer } from '../js/audio.js';

test('a clip that never reports its end does not freeze the game', async () => {
  const fakeCtx = { destination: {}, createBufferSource: () => ({ connect() {}, start() {}, stop() {} }) };
  const t0 = Date.now();
  await playBuffer({ duration: 0.1 }, fakeCtx); // onended is never called
  const ms = Date.now() - t0;
  assert.ok(ms >= 550 && ms < 1500, `took ${ms} ms`);
});

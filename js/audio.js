// Plays the spoken clips. Order of preference for each clip:
//   1. the parent's own recording (saved on this iPad), then
//   2. the bundled file audio/<id>.mp3, then
// A clip with no file is skipped (the caption still shows). The iPad's own
// voice is never used: on iPad it takes over the sound and stops our clips.
// Background music is turned down while anyone is speaking.

import * as store from './store.js';

let ctx = null;
const cache = new Map();   // id -> AudioBuffer | null (null = no file)
let current = null;        // currently playing source
let seqToken = 0;
const listeners = { speakStart: [], speakEnd: [] };

export function on(evt, fn) { listeners[evt].push(fn); }
const emit = evt => listeners[evt].forEach(f => f());

export function context() { return ctx; }

// Must be called from a tap (iOS only allows sound after a touch).
export async function unlock() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state !== 'running') await ctx.resume();
  // Play one silent sample: this is what really unlocks audio on older iOS.
  const b = ctx.createBuffer(1, 1, 22050);
  const s = ctx.createBufferSource();
  s.buffer = b; s.connect(ctx.destination); s.start(0);
  return ctx;
}

async function decode(arrayBuffer) {
  return new Promise((resolve, reject) => ctx.decodeAudioData(arrayBuffer, resolve, reject));
}

async function load(id) {
  if (cache.has(id)) return cache.get(id);
  let buf = null;
  try {
    const rec = await store.getRecording(id);
    if (rec) buf = await decode(await rec.arrayBuffer());
  } catch (e) { console.warn('recording failed to decode', id, e); }
  if (!buf) {
    try {
      const res = await fetch(`audio/${id}.mp3`);
      if (res.ok) buf = await decode(await res.arrayBuffer());
    } catch (e) { /* missing file: fall back to speech */ }
  }
  cache.set(id, buf);
  return buf;
}

export function forget(id) { cache.delete(id); }

export function preload(ids) { return Promise.all(ids.map(id => load(id).catch(() => null))); }

// Wake the sound up if iPad paused it (another app, a phone call, the screen locking).
async function wake() {
  if (!ctx || ctx.state === 'running') return;
  try { await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 300))]); } catch (e) { /* ignore */ }
}

// Resolves when the clip ends, or a little after it should have ended:
// a clip that never reports its end must never freeze the game.
export function playBuffer(buf, c = ctx) {
  return new Promise(resolve => {
    let finished = false;
    const src = c.createBufferSource();
    const done = () => {
      if (finished) return;
      finished = true; clearTimeout(timer);
      if (current === src) current = null;
      resolve();
    };
    const timer = setTimeout(() => { try { src.stop(); } catch (e) { /* not started */ } done(); }, (buf.duration + 0.5) * 1000);
    src.buffer = buf;
    src.connect(c.destination);
    src.onended = done;
    current = src;
    try { src.start(0); } catch (e) { done(); }
  });
}

export function stop() {
  seqToken++;
  if (current) { try { current.stop(); } catch (e) { /* already stopped */ } current = null; }
}

// Play clips one after another. Each item is a clip id, or a number = pause in ms.
// Starting a new sequence stops the old one.
export async function say(...items) {
  stop();
  const token = ++seqToken;
  if (!ctx) return;
  emit('speakStart');
  try {
    for (const item of items.flat()) {
      if (token !== seqToken) return;
      if (typeof item === 'number') { await new Promise(r => setTimeout(r, item)); continue; }
      const buf = await load(item);
      if (token !== seqToken) return;
      if (!buf) continue; // no clip for this one: the caption shows instead
      await wake();
      if (token !== seqToken) return;
      await playBuffer(buf);
      window.__lastSaid = item; (window.__saidLog ||= []).push(item); // used by automated tests
    }
  } finally {
    if (token === seqToken) emit('speakEnd');
  }
}

// A touch is allowed to restart sound on iPad.
if (typeof document !== 'undefined') document.addEventListener('pointerdown', () => { wake(); }, true);

export function isSpeaking() { return !!current; }

// Record the parent's voice. Returns { stop(): Promise<Blob> }.
export async function startRecording() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const type = ['audio/mp4', 'audio/webm', ''].find(t => !t || MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  rec.start();
  return {
    stop: () => new Promise(resolve => {
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        resolve(new Blob(chunks, { type: rec.mimeType || type || 'audio/mp4' }));
      };
      rec.stop();
    }),
  };
}

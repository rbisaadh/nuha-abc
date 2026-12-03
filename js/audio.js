// Plays the spoken clips. Order of preference for each clip:
//   1. the parent's own recording (saved on this iPad), then
//   2. the bundled file audio/<id>.mp3, then
//   3. the iPad's built-in voice (a last resort; it may not speak Bangla).
// Background music is turned down while anyone is speaking.

import { fallbackText } from '../data/content.js';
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

function playBuffer(buf) {
  return new Promise(resolve => {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.onended = () => { if (current === src) current = null; resolve(); };
    current = src;
    src.start(0);
  });
}

function speakFallback(id) {
  return new Promise(resolve => {
    const { text, lang } = fallbackText(id);
    if (!text || !('speechSynthesis' in window)) return resolve();
    const voices = speechSynthesis.getVoices();
    const voice = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(lang.slice(0, 2)));
    if (lang.startsWith('bn') && !voice) return resolve(); // no Bangla voice: stay quiet
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang; if (voice) u.voice = voice; u.rate = 0.85;
    u.onend = resolve; u.onerror = resolve;
    speechSynthesis.speak(u);
    setTimeout(resolve, 6000);
  });
}

export function stop() {
  seqToken++;
  if (current) { try { current.stop(); } catch (e) { /* already stopped */ } current = null; }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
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
      if (buf) await playBuffer(buf); else await speakFallback(item);
      window.__lastSaid = item; // used by automated tests
    }
  } finally {
    if (token === seqToken) emit('speakEnd');
  }
}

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

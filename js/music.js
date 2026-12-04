// Cheerful background music and little reward jingles, made in code
// (no music files, nothing to license). Several tunes and several versions of
// each reward sound, for variety. The tune is original: a slow, happy
// pentatonic loop that can't sound "wrong", over a gentle bass.

let ctx = null, master = null, musicGain = null, fxGain = null;
let playing = false, timer = null, nextTime = 0, step = 0;
let volume = 0.5;
const DUCKED = 0.25; // music level while someone is speaking (fraction of normal)

// Three original tunes (MIDI notes, 0 = rest; one note per eighth note,
// one bass note every 8 steps). A new tune starts each time she opens a section.
const TUNES = [
  { bpm: 96, wave: 'triangle',
    melody: [72,0,76,0,79,0,76,74,72,0,69,0,72,0,0,0, 74,0,76,0,79,81,79,0,76,0,74,0,72,0,0,0,
             76,0,79,0,81,0,79,76,74,0,76,0,79,0,0,0, 81,0,79,76,74,0,76,74,72,0,0,0,72,0,0,0],
    bass: [48,48,45,43,48,48,45,43] },
  { bpm: 108, wave: 'sine', // bouncy, like a music box
    melody: [79,0,79,81,79,0,76,0,74,0,76,0,72,0,0,0, 74,0,74,76,74,0,72,0,69,0,72,0,74,0,0,0,
             79,0,79,81,83,0,81,79,76,0,74,0,76,0,79,0, 81,0,79,0,76,0,74,0,72,0,0,0,0,0,0,0],
    bass: [43,48,45,50,43,48,50,43] },
  { bpm: 88, wave: 'triangle', // slow and gentle
    melody: [67,0,0,72,0,0,76,0,74,0,0,72,0,0,0,0, 69,0,0,72,0,0,74,0,72,0,0,67,0,0,0,0,
             67,0,0,72,0,0,76,0,79,0,0,76,0,0,74,0, 72,0,0,74,0,0,72,0,67,0,0,0,0,0,0,0],
    bass: [48,45,41,43,48,45,43,48] },
];
let tune = 0;
let BEAT = 60 / TUNES[0].bpm / 2;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

export function init(audioCtx) {
  if (ctx) return;
  ctx = audioCtx;
  master = ctx.createGain(); master.connect(ctx.destination);
  musicGain = ctx.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
  fxGain = ctx.createGain(); fxGain.gain.value = 0.6; fxGain.connect(master);
}

function note(freq, start, dur, type, gainNode, level) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(level, start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g); g.connect(gainNode);
  o.start(start); o.stop(start + dur + 0.05);
}

function schedule() {
  while (nextTime < ctx.currentTime + 0.3) {
    const T = TUNES[tune];
    const m = T.melody[step % T.melody.length];
    if (m) note(hz(m), nextTime, BEAT * 1.8, T.wave, musicGain, T.wave === 'sine' ? 0.16 : 0.12);
    if (step % 8 === 0) note(hz(T.bass[(step / 8) % T.bass.length]), nextTime, BEAT * 7, 'sine', musicGain, 0.16);
    if (step % 4 === 2) note(hz(96), nextTime, 0.05, 'square', musicGain, 0.01); // soft tick
    nextTime += BEAT; step++;
  }
}

export function start() {
  if (!ctx || playing) return;
  playing = true;
  nextTime = ctx.currentTime + 0.1;
  musicGain.gain.setTargetAtTime(volume * 0.5, ctx.currentTime, 0.5);
  timer = setInterval(schedule, 100);
}

// Switch to the next tune (fades out and back in).
export function next() {
  tune = (tune + 1) % TUNES.length;
  if (typeof window !== 'undefined') window.__track = tune;
  if (!ctx || !playing) { BEAT = 60 / TUNES[tune].bpm / 2; return; }
  musicGain.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
  setTimeout(() => {
    BEAT = 60 / TUNES[tune].bpm / 2; step = 0; nextTime = ctx.currentTime + 0.1;
    if (playing) musicGain.gain.setTargetAtTime(volume * 0.5, ctx.currentTime, 0.5);
  }, 500);
}

export function stopMusic() {
  if (!ctx || !playing) return;
  playing = false; clearInterval(timer);
  musicGain.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
}

export function setVolume(v) {
  volume = v;
  if (ctx && playing) musicGain.gain.setTargetAtTime(v * 0.5, ctx.currentTime, 0.2);
}

export function duck(on) {
  if (!ctx || !playing) return;
  musicGain.gain.setTargetAtTime(volume * 0.5 * (on ? DUCKED : 1), ctx.currentTime, on ? 0.08 : 0.6);
}

// --- jingles ---
function arp(notes, gap, type = 'triangle', level = 0.25, len = 0.35) {
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  notes.forEach((m, i) => note(hz(m), t + i * gap, len, type, fxGain, level));
}

// Several versions of each reward sound; never the same one twice in a row.
const last = {};
function variant(kind, list) {
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === last[kind]) i = (i + 1) % list.length;
  last[kind] = i;
  if (typeof window !== 'undefined') window.__lastFx = `${kind}${i}`;
  list[i]();
}
// "sparkle": quick high bell notes
function sparkle(notes, gap = 0.05) { arp(notes, gap, 'sine', 0.14, 0.5); }

const SUCCESS = [
  () => { arp([72, 76, 79, 84], 0.09); arp([84, 88], 0.12, 'sine', 0.12, 0.6); },
  () => { arp([67, 72, 76, 79, 84], 0.07, 'triangle', 0.22, 0.3); sparkle([96, 100, 103, 108], 0.06); },
  () => { arp([76, 79, 84], 0.12, 'square', 0.06, 0.25); arp([60, 64, 67, 72], 0.12, 'triangle', 0.2, 0.5); },
  () => { arp([84, 79, 84, 88, 91], 0.08, 'sine', 0.2, 0.35); },
  () => { arp([72, 74, 76, 77, 79, 81, 83, 84], 0.045, 'triangle', 0.18, 0.2); sparkle([96, 103], 0.15); },
];
const BOX = [
  () => arp([76, 81], 0.08, 'triangle', 0.18, 0.25),
  () => arp([79, 84], 0.07, 'sine', 0.2, 0.3),
  () => sparkle([91, 96, 100], 0.05),
];
const STICKER = [
  () => { arp([72, 76, 79, 84, 79, 84, 88, 91], 0.1, 'square', 0.08, 0.3); arp([60, 67, 72], 0.25, 'triangle', 0.2, 0.8); },
  () => { arp([67, 67, 67, 72], 0.12, 'square', 0.07, 0.22); arp([76, 79, 84], 0.18, 'triangle', 0.22, 0.6); sparkle([96, 100, 103, 108, 112], 0.07); },
];
const OOPS = [ // soft and friendly, never a "wrong" buzzer
  () => arp([67, 64], 0.15, 'sine', 0.18, 0.4),
  () => arp([72, 71, 69], 0.1, 'sine', 0.14, 0.3),
  () => { arp([60, 67], 0.12, 'triangle', 0.15, 0.25); },
];

export const jingle = {
  success: () => variant('success', SUCCESS),
  sticker: () => variant('sticker', STICKER),
  tryAgain: () => variant('oops', OOPS),
  pop: () => arp([84], 0.01, 'sine', 0.15, 0.12),
  boxDone: () => variant('box', BOX),
};

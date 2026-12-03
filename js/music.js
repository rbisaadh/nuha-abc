// Cheerful background music and little reward jingles, made in code
// (no music files, nothing to license). The tune is original: a slow, happy
// pentatonic loop that can't sound "wrong", over a gentle bass.

let ctx = null, master = null, musicGain = null, fxGain = null;
let playing = false, timer = null, nextTime = 0, step = 0;
let volume = 0.5;
const DUCKED = 0.25; // music level while someone is speaking (fraction of normal)

const BPM = 96;
const BEAT = 60 / BPM / 2; // eighth notes
// MIDI notes. 0 = rest. Two 16-step phrases in C major pentatonic.
const MELODY = [
  72, 0, 76, 0, 79, 0, 76, 74, 72, 0, 69, 0, 72, 0, 0, 0,
  74, 0, 76, 0, 79, 81, 79, 0, 76, 0, 74, 0, 72, 0, 0, 0,
  76, 0, 79, 0, 81, 0, 79, 76, 74, 0, 76, 0, 79, 0, 0, 0,
  81, 0, 79, 76, 74, 0, 76, 74, 72, 0, 0, 0, 72, 0, 0, 0,
];
const BASS = [48, 48, 45, 43, 48, 48, 45, 43]; // one note every 8 steps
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
    const m = MELODY[step % MELODY.length];
    if (m) note(hz(m), nextTime, BEAT * 1.8, 'triangle', musicGain, 0.12);
    if (step % 8 === 0) note(hz(BASS[(step / 8) % BASS.length]), nextTime, BEAT * 7, 'sine', musicGain, 0.16);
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

export const jingle = {
  success: () => { arp([72, 76, 79, 84], 0.09); arp([84, 88], 0.12, 'sine', 0.12, 0.6); },
  sticker: () => { arp([72, 76, 79, 84, 79, 84, 88, 91], 0.1, 'square', 0.08, 0.3); arp([60, 67, 72], 0.25, 'triangle', 0.2, 0.8); },
  tryAgain: () => arp([67, 64], 0.15, 'sine', 0.18, 0.4),
  pop: () => arp([84], 0.01, 'sine', 0.15, 0.12),
  boxDone: () => arp([76, 81], 0.08, 'triangle', 0.18, 0.25),
};

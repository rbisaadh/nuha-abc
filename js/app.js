import { LETTERS, BN, STICKERS, STICKER_PAGES, CHEERS, clipId } from '../data/content.js';
import { letterGuide } from './guide.js';
import { Recognizer } from './recognizer.js';
import { builtinTemplates } from './templates.js';
import { DrawPad } from './canvas.js';
import * as audio from './audio.js';
import * as music from './music.js';
import * as L from './lessons.js';
import * as store from './store.js';
import { confetti } from './celebrate.js';
import { renderParent } from './parent.js';
import { SHAPES, SHAPE_ORDER, makeShapeRecognizer, checkShape, fitOutline, shapeSVG } from './shapes.js';
import { PaintArea } from './paint.js';
import { setupBangla } from './bangla.js';
import { setupNumbers } from './numbers.js';
import { setupFruits } from './fruits.js';
import { setupArabic } from './arabic.js';
import { setupDuas } from './duas.js';
import { setupFamily } from './family.js';

const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.floor(Math.random() * a.length)];
const sound = clipId.sound, wordClip = clipId.word, bn = clipId.bn, cvc = clipId.cvc, name = clipId.name;
const PRAISE = ['praise1', 'praise2', 'praise3', 'praise4'].map(bn);

// ---------- saved data & recognizer ----------
const data = store.load();
if (!data.progress) data.progress = L.fresh();
// Stickers from the first version that are no longer in the book: swap for new ones.
data.progress.stickers = data.progress.stickers.map(st => (STICKERS.includes(st) ? st : null));
for (let i = 0; i < data.progress.stickers.length; i++) {
  if (!data.progress.stickers[i]) data.progress.stickers[i] = STICKERS.find(x => !data.progress.stickers.includes(x)) || STICKERS[0];
}
const persist = () => store.save(data);

const rec = new Recognizer(builtinTemplates());
const MAX_SAMPLES = 6;
function loadSamples() {
  rec.removeSource('user');
  for (const [letter, list] of Object.entries(data.samples)) for (const s of list) rec.add(letter, s, 'user');
}
loadSamples();

// Keep a copy of her writing as an example of this letter, so recognition
// gets used to her handwriting.
function learn(letter, strokes) {
  const small = strokes.map(s => s.filter((_, i) => i % 2 === 0 || i === s.length - 1).map(([x, y]) => [Math.round(x), Math.round(y)]));
  const list = data.samples[letter] || (data.samples[letter] = []);
  list.push(small);
  if (list.length > MAX_SAMPLES) list.shift();
  rec.add(letter, small, 'user');
  persist();
}

// ---------- speaking with a caption ----------
const bubble = $('#bubble');
let bubbleTimer = null;
async function speak(...ids) {
  const flat = ids.flat();
  // the first Bangla line that has text (titles and names have none)
  const firstBn = flat.find(x => typeof x === 'string' && x.startsWith('bn/') && BN[x.slice(3)]);
  clearTimeout(bubbleTimer);
  if (firstBn) { bubble.textContent = BN[firstBn.slice(3)]; bubble.hidden = false; }
  await audio.say(flat);
  bubbleTimer = setTimeout(() => { bubble.hidden = true; }, 600);
}
audio.on('speakStart', () => music.duck(true));
audio.on('speakEnd', () => music.duck(false));

// ---------- screens ----------
let screen = 'start';
let visit = 0; // changes every time a screen is opened; stale timers check it
const enter = {};
function show(name, opts = {}) {
  // A new version is ready: take it now, while nothing is going on.
  if (name === 'home' && update.ready) { location.reload(); return; }
  audio.stop();
  bubble.hidden = true;
  for (const o of ['#reveal', '#choose', '#sticker-pop']) $(o).hidden = true;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === `s-${name}`));
  screen = name; visit++;
  window.__screen = name;
  enter[name]?.(visit, opts);
}
const still = v => v === visit;

document.addEventListener('click', e => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  if (b.dataset.go === 'words' && !L.wordsOpen(data.progress, data.settings)) {
    music.jingle.tryAgain();
    b.classList.add('wiggle'); setTimeout(() => b.classList.remove('wiggle'), 600);
    return;
  }
  music.jingle.pop();
  if (b.dataset.go !== 'home' && b.dataset.go !== 'parent') music.next(); // a new tune for each section
  show(b.dataset.go, { ...b.dataset });
});

// ---------- start ----------
$('#btn-start').addEventListener('click', async () => {
  const ctx = await audio.unlock();
  music.init(ctx);
  music.setVolume(data.settings.music);
  music.start();
  show('home');
  speak(bn('welcome'));
  audio.preload([...Object.keys(BN).map(bn), ...Object.keys(LETTERS).map(sound)]);
});
document.addEventListener('visibilitychange', () => {
  const ctx = audio.context();
  if (!ctx) return;
  if (document.hidden) ctx.suspend(); else ctx.resume();
});

// ---------- home ----------
enter.home = () => {
  const open = L.wordsOpen(data.progress, data.settings);
  $('#card-words').classList.toggle('locked', !open);
  $('#words-lock').hidden = open;
  const n = data.progress.stickers.length;
  $('#sticker-count').textContent = n ? n : '';
};

// Parent settings: press and hold the gear for 1.5 seconds.
{
  const gear = $('#btn-gear'), ring = $('#gear-ring');
  let t0 = 0, raf = 0;
  const tick = () => {
    const p = Math.min(1, (performance.now() - t0) / 1500);
    ring.style.setProperty('--p', p);
    if (p >= 1) { cancel(); show('parent'); return; }
    raf = requestAnimationFrame(tick);
  };
  const cancel = () => { cancelAnimationFrame(raf); raf = 0; ring.style.setProperty('--p', 0); };
  gear.addEventListener('pointerdown', e => { e.preventDefault(); t0 = performance.now(); raf = requestAnimationFrame(tick); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => gear.addEventListener(ev, cancel));
  gear.addEventListener('contextmenu', e => e.preventDefault());
}

// ---------- shared: show a letter with its picture ----------
const pairHTML = l => `${l.toUpperCase()}<span class="small">${l}</span>`;
function wordHTML(l) {
  const w = LETTERS[l].word;
  const i = w.indexOf(l);
  return i < 0 ? w : `${w.slice(0, i)}<b class="hit">${i === 0 ? l.toUpperCase() : l}</b>${w.slice(i + 1)}`;
}
function showReveal(l) {
  $('#reveal-pair').innerHTML = pairHTML(l);
  $('#reveal-pic').textContent = LETTERS[l].emoji;
  $('#reveal-word').innerHTML = wordHTML(l);
  $('#reveal').hidden = false;
}
const hideReveal = () => { $('#reveal').hidden = true; };

function wiggle(el) { el.classList.remove('wiggle'); void el.offsetWidth; el.classList.add('wiggle'); }

// A sticker every 5 right answers.
async function maybeSticker(v) {
  if (!L.earnedSticker(data.progress)) return;
  const have = new Set(data.progress.stickers);
  const s = pick(STICKERS.filter(x => !have.has(x)).concat(have.size >= STICKERS.length ? STICKERS : []));
  data.progress.stickers.push(s);
  persist();
  if (!still(v)) return;
  $('#sticker-big').textContent = s;
  $('#sticker-pop').hidden = false;
  music.jingle.sticker();
  confetti(200);
  await speak(bn('sticker'), 500, bn(pick(CHEERS)));
  await sleep(600);
  $('#sticker-pop').hidden = true;
}
$('#sticker-pop').addEventListener('click', () => { $('#sticker-pop').hidden = true; });

// Words become available: say so once.
async function maybeWordsOpened() {
  if (data.progress.wordsAnnounced || !L.wordsOpen(data.progress, data.settings)) return;
  data.progress.wordsAnnounced = true; persist();
  await speak(bn('words_open'));
}

// ---------- free play: she writes, we say the sound ----------
let freeBusy = false;
const freePad = new DrawPad($('#pad-free'), { onDone: strokes => freeDone(strokes) });

enter.free = () => {
  freePad.clear(); freePad.enabled = true; freeBusy = false;
  speak(bn('free_prompt'));
};

let freeSkip = null; // tapping the letter card skips back to writing
async function freeShow(letter, v) {
  freeBusy = true; freePad.enabled = false;
  $('#choose').hidden = true;
  showReveal(letter);
  music.jingle.pop();
  const skipped = new Promise(r => { freeSkip = r; });
  try {
    await Promise.race([
      (async () => {
        await speak(...letterSpeech(letter), ...(Math.random() < 0.2 ? cheer() : []));
        await sleep(900);
      })(),
      skipped,
    ]);
  } finally {
    freeSkip = null;
    // Whatever happens with the sound, the writing box always comes back.
    if (still(v)) {
      audio.stop();
      hideReveal();
      freePad.clear(); freePad.enabled = true; freeBusy = false;
    }
  }
}
window.__freeReady = () => freePad.enabled && !freeBusy && $('#reveal').hidden; // for automated tests
$('#reveal').addEventListener('click', () => { if (screen === 'free' && freeSkip) freeSkip(); });
// Tapping beside the "which one?" letters closes them and lets her write again.
$('#choose').addEventListener('click', e => {
  if (screen !== 'free' || e.target.closest('button')) return;
  $('#choose').hidden = true; audio.stop();
  freePad.clear(); freePad.enabled = true; freeBusy = false;
});

async function freeDone(strokes) {
  if (freeBusy) return;
  const v = visit;
  const r = rec.read(strokes);
  window.__lastRead = r;
  if (r.kind === 'letter') return freeShow(r.letter, v);
  if (r.kind === 'choose') {
    freeBusy = true;
    const row = $('#choose-row');
    row.innerHTML = '';
    for (const l of r.options) {
      const b = document.createElement('button');
      b.innerHTML = pairHTML(l);
      b.dataset.letter = l;
      b.addEventListener('click', () => { learn(l, strokes); freeShow(l, v); });
      row.appendChild(b);
    }
    $('#choose').hidden = false;
    speak(bn('which_one'));
    return;
  }
  // couldn't read it
  freeBusy = true;
  music.jingle.tryAgain();
  wiggle($('#pad-free').parentElement);
  try { await speak(bn('again')); } finally {
    if (still(v)) { freePad.clear(); freePad.enabled = true; freeBusy = false; }
  }
}

// ---------- the sound game: hear a sound, write the letter ----------
const ROUND = 5; // questions per round, then the 3 warm-up boxes again
const quiz = { target: null, misses: 0, busy: false, firstPrompt: true, asked: 0, lastWarmup: [] };
const quizPad = new DrawPad($('#pad-quiz'), {
  onDone: strokes => (quizPad.tracing ? quizPad.tracing(strokes) : quizDone(strokes)),
});

function drawStars() {
  const n = data.progress.correctTotal % 5;
  $('#quiz-stars').textContent = '⭐'.repeat(n) + '☆'.repeat(5 - n);
}

enter.quiz = v => {
  quiz.lastWarmup = [];
  drawStars();
  startWarmup(v);
};

// Warm-up: "Nuha, write these letters!" — three boxes, each with its letter shown.
// A mistake in a box shows guiding dots in that box, traced twice.
function startWarmup(v) {
  const wrap = $('#warmup');
  wrap.innerHTML = ''; wrap.classList.add('show');
  $('#quiz-stage').classList.add('hidden');
  $('#quiz-replay').hidden = true;
  quiz.target = null; quiz.asked = 0; quiz.firstPrompt = true;
  window.__quizTarget = null; window.__warmups = (window.__warmups || 0) + 1;
  quizPad.tracing = null; quizPad.enabled = false;
  const letters = L.warmupLetters(data.progress, 3, Math.random, quiz.lastWarmup);
  quiz.lastWarmup = letters;
  let done = 0;
  letters.forEach(l => {
    const col = document.createElement('div'); col.className = 'col';
    col.innerHTML = `<div class="label">${l.toUpperCase()}</div><div class="box"><canvas></canvas></div>`;
    wrap.appendChild(col);
    const box = col.querySelector('.box');
    const boxDone = async strokes => {
      pad.enabled = false; box.classList.add('done');
      learn(l, strokes);
      music.jingle.boxDone();
      const finished = ++done === letters.length; // decide now: another box may finish while we speak
      await speak(sound(l), 350, wordClip(l));
      if (finished && still(v)) {
        confetti(); music.jingle.success();
        await speak(pick(PRAISE));
        await sleep(500);
        if (still(v)) nextQuestion(v);
      }
    };
    const pad = new DrawPad(box.querySelector('canvas'), {
      idleMs: 1000,
      onDone: async strokes => {
        if (pad.tracing) return pad.tracing(strokes);
        if (rec.check(strokes, l).ok) return boxDone(strokes);
        music.jingle.tryAgain(); wiggle(box);
        const traced = await traceTwice(pad, letterGuide(l), v);
        if (traced && still(v)) boxDone(traced);
      },
    });
  });
  speak(bn('warmup_prompt'));
}

// Show guiding dots on a pad; she traces them twice. Resolves with her last
// trace (or null if she left the screen).
// opts.times: how many traces (default 2); opts.dots: options for the dots.
function traceTwice(pad, guideStrokes, v, prompt = bn('trace_dots'), { times = 2, dots = {} } = {}) {
  return new Promise(resolve => {
    let left = times;
    pad.clear(); pad.setDots(guideStrokes, dots); pad.enabled = true;
    window.__tracePad = pad; // for automated tests
    if (prompt) speak(prompt);
    const myVisit = v;
    pad.tracing = async strokes => {
      if (!still(myVisit)) { pad.tracing = null; return resolve(null); }
      const sc = pad.traceScore();
      window.__lastTrace = sc;
      if (!sc.ok) {
        // Still on the dots but not finished: let her carry on.
        if (sc.onPath >= 0.6 && sc.covered >= 0.2) return;
        music.jingle.tryAgain(); pad.clear(); speak(prompt || bn('again'));
        return;
      }
      left--;
      music.jingle.boxDone();
      if (left > 0) {
        pad.enabled = false;
        await sleep(700);
        pad.clear(); pad.enabled = true;
        speak(bn('trace_again'));
        return;
      }
      pad.tracing = null;
      pad.lastDots = pad.dots;
      pad.setDots(null);
      resolve(strokes);
    };
  });
}

// "P এর উচ্চারণ হবে /p/ … আর P for pen!"
const letterLine = l => [name(l), 100, bn('er_uccharon'), 150, sound(l), 450, bn('ar'), 100, wordClip(l)];
const letterSpeech = l => [bn('this_sound'), 150, sound(l), 500, ...letterLine(l)];

// Sometimes add a personal cheer after a right answer.
let lastCheer = null;
function cheer() {
  if (data.progress.correctTotal % 5 === 4) return [600, bn('sticker_soon')];
  if (Math.random() > 0.25) return [];
  const c = pick(CHEERS.filter(x => x !== lastCheer));
  lastCheer = c;
  return [600, bn(c)];
}

async function nextQuestion(v) {
  if (!still(v)) return;
  $('#warmup').innerHTML = ''; $('#warmup').classList.remove('show');
  $('#quiz-stage').classList.remove('hidden');
  $('#quiz-replay').hidden = false;
  hideReveal();
  quiz.target = L.pickNext(data.progress);
  quiz.misses = 0; quiz.busy = false; quiz.asked++;
  window.__quizTarget = quiz.target;
  quizPad.tracing = null;
  quizPad.clear(); quizPad.setDots(null); quizPad.enabled = true;
  wiggle($('#quiz-replay'));
  // The sound twice, so she can really hear it.
  const t = quiz.target;
  if (quiz.firstPrompt) { quiz.firstPrompt = false; await speak(bn('quiz_prompt'), 300, sound(t), 700, sound(t)); }
  else await speak(sound(t), 700, sound(t));
}

$('#quiz-replay').addEventListener('click', () => { if (quiz.target) speak(sound(quiz.target), 700, sound(quiz.target)); });

async function quizWin(t, strokes, v) {
  quiz.busy = true; quizPad.enabled = false;
  let out = {};
  if (quiz.misses === 0) out = L.record(data.progress, t, true);
  else data.progress.correctTotal++; // right after tracing still counts towards stickers
  learn(t, strokes);
  persist();
  drawStars();
  confetti(); music.jingle.success();
  showReveal(t);
  await speak(pick(PRAISE), 300, ...letterLine(t), ...cheer());
  if (!still(v)) return;
  await sleep(700);
  hideReveal();
  await maybeSticker(v);
  drawStars();
  await maybeWordsOpened();
  if (!still(v)) return;
  if (quiz.asked >= ROUND) return startWarmup(v); // round finished: back to the 3 boxes
  return nextQuestion(v);
}

async function quizDone(strokes) {
  if (quiz.busy || !quiz.target) return;
  const v = visit, t = quiz.target;
  const res = rec.check(strokes, t);
  window.__lastCheck = res;
  if (res.ok) return quizWin(t, strokes, v);
  // One mistake: show the dots of the letter we asked for, trace it twice.
  quiz.busy = true;
  quiz.misses++;
  L.record(data.progress, t, false); persist();
  music.jingle.tryAgain(); wiggle($('#quiz-stage'));
  quizPad.clear();
  await speak(bn('almost'), 200, sound(t));
  if (!still(v)) return;
  quiz.busy = false;
  const traced = await traceTwice(quizPad, letterGuide(t), v);
  if (traced && still(v)) quizWin(t, traced, v);
}

// ---------- word game: c-a-t ----------
const wordsState = { word: null, last: null, done: 0, firstPrompt: true };
enter.words = v => { wordsState.firstPrompt = true; nextWord(v); };

function sayWordSounds(w) { return [...w].flatMap((ch, i) => (i ? [450, sound(ch)] : [sound(ch)])); }

async function nextWord(v) {
  const list = L.availableWords(data.progress, data.settings).filter(w => w.word !== wordsState.last);
  const w = pick(list);
  wordsState.word = w; wordsState.last = w.word; wordsState.done = 0;
  window.__word = w.word;
  $('#words-next').hidden = true;
  const pic = $('#word-pic'); pic.textContent = '❓'; pic.classList.remove('show');
  const wrap = $('#word-boxes'); wrap.innerHTML = '';
  [...w.word].forEach((ch, i) => {
    const box = document.createElement('div'); box.className = 'box';
    box.innerHTML = '<canvas></canvas>';
    wrap.appendChild(box);
    const pad = new DrawPad(box.querySelector('canvas'), {
      idleMs: 1000,
      onDone: async strokes => {
        const res = rec.check(strokes, ch);
        if (res.ok) {
          pad.enabled = false; box.classList.add('done');
          box.insertAdjacentHTML('beforeend', `<div class="got">${ch}</div>`);
          learn(ch, strokes);
          music.jingle.boxDone();
          wordsState.done++;
          if (wordsState.done < w.word.length) return speak(sound(ch));
          await speak(sound(ch));
          return wordFinished(v, w);
        }
        music.jingle.tryAgain(); wiggle(box); pad.clear();
        speak(bn('almost'), 200, sound(ch));
      },
    });
    void i;
  });
  const intro = wordsState.firstPrompt ? [bn('word_prompt'), 400] : [];
  wordsState.firstPrompt = false;
  await speak(...intro, ...sayWordSounds(w.word));
}

async function wordFinished(v, w) {
  if (!still(v)) return;
  const pic = $('#word-pic'); pic.textContent = w.emoji; pic.classList.add('show');
  confetti(); music.jingle.success();
  data.progress.correctTotal++; persist();
  await speak(bn('word_blend'), 200, ...sayWordSounds(w.word), 500, cvc(w.word), 600, pick(PRAISE));
  if (!still(v)) return;
  await maybeSticker(v);
  $('#words-next').hidden = false;
  await sleep(2500);
  if (still(v) && wordsState.word === w) nextWord(v);
}
$('#words-replay').addEventListener('click', () => { if (wordsState.word) speak(...sayWordSounds(wordsState.word.word)); });
$('#words-next').addEventListener('click', () => nextWord(visit));

// ---------- shapes: draw it, then colour it in ----------
const shapeRec = makeShapeRecognizer();
const shapeState = { target: null, busy: false };
const shapePad = new DrawPad($('#pad-shape'), {
  idleMs: 1200,
  onDone: strokes => (shapePad.tracing ? shapePad.tracing(strokes) : shapeDone(strokes)),
});
const CRAYONS = ['#ff4d6d', '#ff9f1c', '#ffd23f', '#3ccf8e', '#2d9cdb', '#9b5de5'];
const painter = new PaintArea($('#paint-shape'), {
  onProgress: f => { window.__paintFilled = f; if (f >= 0.7 && shapeState.coloring) finishColoring(visit); },
});
{
  const row = $('#crayons');
  CRAYONS.forEach((c, i) => {
    const b = document.createElement('button');
    b.style.background = c; b.dataset.color = c;
    if (i === 0) b.classList.add('sel');
    b.addEventListener('click', () => {
      painter.color = c; music.jingle.pop();
      row.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b));
    });
    row.appendChild(b);
  });
  const done = document.createElement('button');
  done.className = 'done-btn'; done.textContent = '✓'; done.id = 'paint-done';
  done.addEventListener('click', () => { if (shapeState.coloring) finishColoring(visit); });
  row.appendChild(done);
}

function drawMyPictures() {
  $('#my-pictures').innerHTML = (data.pictures || []).slice(-6).map(src => `<img src="${src}" alt="">`).join('');
}

enter.shapes = v => { drawMyPictures(); nextShape(v); };

function nextShape(v) {
  if (!still(v)) return;
  const i = (data.progress.shapeIdx || 0) % SHAPE_ORDER.length;
  const t = SHAPE_ORDER[i];
  shapeState.target = t; shapeState.busy = false; shapeState.coloring = false;
  window.__shapeTarget = t;
  $('#shape-target').innerHTML = shapeSVG(t, '#ffd6e5', 84);
  $('#paint-shape').hidden = true; $('#crayons').hidden = true;
  shapePad.tracing = null; shapePad.clear(); shapePad.setDots(null); shapePad.enabled = true;
  speak(bn(`draw_${t}`));
}
$('#shape-replay').addEventListener('click', () => { if (shapeState.target) speak(bn(`draw_${shapeState.target}`)); });

async function shapeDone(strokes) {
  if (shapeState.busy) return;
  const v = visit, t = shapeState.target;
  const res = checkShape(shapeRec, strokes, t);
  window.__lastShape = res;
  if (res.ok) return shapeWin(t, strokes, v);
  shapeState.busy = true;
  music.jingle.tryAgain(); wiggle($('#shape-stage'));
  shapePad.clear();
  await sleep(300);
  shapeState.busy = false;
  const traced = await traceTwice(shapePad, [SHAPES[t].outline], v, bn('shape_trace'));
  if (traced && still(v)) shapeWin(t, traced, v, true);
}

async function shapeWin(t, strokes, v, fromDots = false) {
  shapeState.busy = true; shapePad.enabled = false;
  confetti(); music.jingle.success();
  // Snap to a clean shape where she drew it (at least a comfortable size to colour).
  const W = shapePad.w, H = shapePad.h;
  let box;
  if (fromDots) {
    const xs = shapePad.lastDots.map(d => d.x), ys = shapePad.lastDots.map(d => d.y);
    box = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  } else {
    const pts = strokes.flat();
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    box = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  }
  const minSide = Math.min(W, H) * 0.6;
  let [bx, by, bw, bh] = box;
  if (Math.max(bw, bh) < minSide) { const cx = bx + bw / 2, cy = by + bh / 2; const k = minSide / Math.max(bw, bh, 1); bw *= k; bh *= k; bx = cx - bw / 2; by = cy - bh / 2; }
  bx = Math.max(10, Math.min(bx, W - bw - 10)); by = Math.max(10, Math.min(by, H - bh - 10));
  bw = Math.min(bw, W - 20); bh = Math.min(bh, H - 20);
  const outline = fitOutline(t, bx, by, bw, bh);
  shapePad.clear(); shapePad.setDots(null);
  $('#paint-shape').hidden = false;
  painter.start(outline);
  painter.enabled = false;
  await speak(pick(PRAISE));
  if (!still(v)) return;
  $('#crayons').hidden = false;
  painter.enabled = true;
  shapeState.coloring = true;
  speak(bn('color_it'));
}

async function finishColoring(v) {
  if (!shapeState.coloring) return;
  shapeState.coloring = false; painter.enabled = false;
  $('#crayons').hidden = true;
  confetti(160); music.jingle.success();
  data.pictures = (data.pictures || []).concat(painter.thumbnail()).slice(-12);
  data.progress.shapeIdx = (data.progress.shapeIdx || 0) + 1;
  data.progress.correctTotal++;
  persist(); drawMyPictures();
  await speak(bn('shape_done'), ...cheer());
  if (!still(v)) return;
  await maybeSticker(v);
  await sleep(600);
  nextShape(v);
}

// ---------- sticker book: 2 pages (fun things, food) ----------
let stickerPage = 0;
function drawStickerPage() {
  const book = $('#sticker-book');
  const have = new Set(data.progress.stickers);
  book.innerHTML = '';
  book.classList.remove('turn'); void book.offsetWidth; book.classList.add('turn');
  for (const st of STICKER_PAGES[stickerPage]) {
    const d = document.createElement('div');
    d.className = 'sticker' + (have.has(st) ? '' : ' empty');
    d.textContent = have.has(st) ? st : '?';
    book.appendChild(d);
  }
  $('#page-dots').innerHTML = STICKER_PAGES.map((_, i) => `<span class="${i === stickerPage ? 'on' : ''}"></span>`).join('');
  $('#page-prev').style.visibility = stickerPage > 0 ? 'visible' : 'hidden';
  $('#page-next').style.visibility = stickerPage < STICKER_PAGES.length - 1 ? 'visible' : 'hidden';
}
function turnPage(d) {
  const n = Math.max(0, Math.min(STICKER_PAGES.length - 1, stickerPage + d));
  if (n !== stickerPage) { stickerPage = n; music.jingle.pop(); drawStickerPage(); }
}
$('#page-prev').addEventListener('click', () => turnPage(-1));
$('#page-next').addEventListener('click', () => turnPage(1));
{
  let x0 = null;
  const book = $('#sticker-book');
  book.addEventListener('pointerdown', e => { x0 = e.clientX; });
  book.addEventListener('pointerup', e => {
    if (x0 !== null && Math.abs(e.clientX - x0) > 60) turnPage(e.clientX < x0 ? 1 : -1);
    x0 = null;
  });
}
enter.stickers = () => { stickerPage = 0; drawStickerPage(); };

// ---------- round 2 sections: বাংলা বর্ণ, numbers, fruits & vegetables ----------
const shared = {
  $, speak, sleep, pick, still, confetti, music, DrawPad, traceTwice, maybeSticker, cheer, wiggle,
  data, persist, PRAISE, bn, drawStarsFor: el => { const n = data.progress.correctTotal % 5; el.textContent = '⭐'.repeat(n) + '☆'.repeat(5 - n); },
  visit: () => visit, store,
  hasClip: async id => !!(await audio.preload([id]))[0],
};
enter.bangla = setupBangla(shared);
enter.numbers = setupNumbers(shared);
enter.fruits = setupFruits(shared);
// round 3: আরবি হরফ, দোয়া ও সূরা, আমার পরিবার
enter.arabic = setupArabic(shared);
enter.duas = setupDuas(shared);
enter.family = setupFamily(shared);

// ---------- parent screen ----------
enter.parent = () => renderParent($('#parent-body'), {
  update, shared, data, persist, rec, loadSamples, speak, audio, music, store, DrawPad,
  resetProgress: () => { data.progress = L.fresh(); persist(); },
});

// ---------- offline support and updates ----------
// The service worker (sw.js) downloads a new version in the background and
// reports progress; once it has taken over, the page reloads at a calm moment
// (start or home screen). The parent screen shows this state.
const update = { state: 'checking', version: '', done: 0, total: 0, ready: false, reg: null, listeners: new Set() };
update.emit = () => { window.__update = { ...update, listeners: undefined, reg: undefined }; update.listeners.forEach(f => f()); };
update.check = async () => {
  if (!update.reg) return;
  update.state = 'checking'; update.emit();
  try { await update.reg.update(); } catch { /* offline */ }
  if (!update.reg.installing && !update.reg.waiting && !update.ready) { update.state = navigator.onLine ? 'current' : 'offline'; update.emit(); }
};
update.text = () => {
  const v = update.version ? `Version ${update.version}` : 'Version: (first visit)';
  const s = {
    checking: 'checking for a new version…',
    current: 'up to date ✓',
    offline: 'offline — will check next time',
    downloading: update.total ? `downloading the new version (${update.done} of ${update.total})…` : 'downloading the new version…',
    installed: 'new version downloaded — switching…',
    ready: 'new version ready — it starts when Nuha goes to the home screen',
    failed: 'could not download the new version — it will try again',
  }[update.state] || '';
  return `${v} · ${s}`;
};
update.listeners.add(() => { const el = $('#app-version'); if (el) el.textContent = update.version ? `v ${update.version}` + (update.state === 'downloading' ? ' ↓' : '') : ''; });
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const sw = navigator.serviceWorker;
  const hadController = !!sw.controller;
  sw.addEventListener('message', e => {
    const m = e.data || {};
    if (m.type === 'sw-version') update.version = m.version;
    if (m.type === 'sw-progress' && m.version !== update.version) { update.state = 'downloading'; update.done = m.done; update.total = m.total; }
    if (m.type === 'sw-ready' && m.version !== update.version) update.state = 'installed';
    update.emit();
  });
  sw.addEventListener('controllerchange', () => {
    if (!hadController) { sw.controller?.postMessage('version'); return; } // first install: nothing old to replace
    update.ready = true; update.state = 'ready'; update.emit();
    if (screen === 'start' || screen === 'home') location.reload();
  });
  sw.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    update.reg = reg;
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      update.state = 'downloading'; update.emit();
      w?.addEventListener('statechange', () => { if (w.state === 'redundant' && !update.ready) { update.state = 'failed'; update.emit(); } });
    });
    sw.controller?.postMessage('version');
    update.check();
  }).catch(e => console.warn('offline mode unavailable', e));
  // The iPad often brings back a sleeping app instead of starting it fresh.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') update.check(); });
}

// For automated tests only.
window.__app = { data, rec, show, L, update };

import { LETTERS, BN, STICKERS, clipId } from '../data/content.js';
import { Recognizer } from './recognizer.js';
import { builtinTemplates } from './templates.js';
import { DrawPad } from './canvas.js';
import * as audio from './audio.js';
import * as music from './music.js';
import * as L from './lessons.js';
import * as store from './store.js';
import { confetti } from './celebrate.js';
import { renderParent } from './parent.js';

const $ = s => document.querySelector(s);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const pick = a => a[Math.floor(Math.random() * a.length)];
const sound = clipId.sound, wordClip = clipId.word, bn = clipId.bn, cvc = clipId.cvc;
const PRAISE = ['praise1', 'praise2', 'praise3', 'praise4'].map(bn);

// ---------- saved data & recognizer ----------
const data = store.load();
if (!data.progress) data.progress = L.fresh();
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
  const firstBn = flat.find(x => typeof x === 'string' && x.startsWith('bn/'));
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
function show(name) {
  audio.stop();
  bubble.hidden = true;
  for (const o of ['#reveal', '#choose', '#sticker-pop']) $(o).hidden = true;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === `s-${name}`));
  screen = name; visit++;
  enter[name]?.(visit);
  window.__screen = name;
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
  show(b.dataset.go);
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
  return i < 0 ? w : `${w.slice(0, i)}<b>${l}</b>${w.slice(i + 1)}`;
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
  await speak(bn('sticker'));
  await sleep(900);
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

async function freeShow(letter, v) {
  freeBusy = true; freePad.enabled = false;
  $('#choose').hidden = true;
  showReveal(letter);
  music.jingle.pop();
  await speak(bn('this_sound'), 150, sound(letter), 450, wordClip(letter));
  if (!still(v)) return;
  await sleep(900);
  if (!still(v)) return;
  hideReveal();
  freePad.clear(); freePad.enabled = true; freeBusy = false;
}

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
  await speak(bn('again'));
  if (!still(v)) return;
  freePad.clear(); freeBusy = false;
}

// ---------- the sound game: hear a sound, write the letter ----------
const quiz = { target: null, misses: 0, busy: false, firstPrompt: true, warm: [] };
const quizPad = new DrawPad($('#pad-quiz'), { onDone: strokes => quizDone(strokes) });

function drawStars() {
  const n = data.progress.correctTotal % 5;
  $('#quiz-stars').textContent = '⭐'.repeat(n) + '☆'.repeat(5 - n);
}

enter.quiz = v => {
  quiz.firstPrompt = true;
  drawStars();
  startWarmup(v);
};

// Warm-up: "Nuha, write these letters!" — three boxes, each with its letter shown.
function startWarmup(v) {
  const wrap = $('#warmup');
  wrap.innerHTML = ''; wrap.classList.add('show');
  $('#quiz-stage').classList.add('hidden');
  $('#quiz-replay').hidden = true;
  const letters = L.warmupLetters(data.progress, 3);
  let done = 0;
  letters.forEach(l => {
    const col = document.createElement('div'); col.className = 'col';
    col.innerHTML = `<div class="label">${l.toUpperCase()}</div><div class="box"><canvas></canvas></div>`;
    wrap.appendChild(col);
    const box = col.querySelector('.box');
    const pad = new DrawPad(box.querySelector('canvas'), {
      idleMs: 1000,
      onDone: async strokes => {
        const res = rec.check(strokes, l);
        if (res.ok) {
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
        } else {
          music.jingle.tryAgain(); wiggle(box);
          pad.clear();
          speak(bn('again'));
        }
      },
    });
  });
  speak(bn('warmup_prompt'));
}

async function nextQuestion(v) {
  if (!still(v)) return;
  $('#warmup').innerHTML = ''; $('#warmup').classList.remove('show');
  $('#quiz-stage').classList.remove('hidden');
  $('#quiz-replay').hidden = false;
  hideReveal();
  quiz.target = L.pickNext(data.progress);
  quiz.misses = 0; quiz.busy = false;
  window.__quizTarget = quiz.target;
  quizPad.clear(); quizPad.setGuide(null); quizPad.enabled = true;
  wiggle($('#quiz-replay'));
  if (quiz.firstPrompt) { quiz.firstPrompt = false; await speak(bn('quiz_prompt'), 300, sound(quiz.target)); }
  else await speak(sound(quiz.target));
}

$('#quiz-replay').addEventListener('click', () => { if (quiz.target) speak(sound(quiz.target)); });

async function quizDone(strokes) {
  if (quiz.busy || !quiz.target) return;
  const v = visit, t = quiz.target;
  const res = rec.check(strokes, t);
  window.__lastCheck = res;
  if (res.ok) {
    quiz.busy = true; quizPad.enabled = false;
    const out = L.record(data.progress, t, quiz.misses === 0);
    // Right after a miss still counts towards stickers (it just isn't "known" yet).
    if (quiz.misses > 0) data.progress.correctTotal++;
    learn(t, strokes);
    persist();
    drawStars();
    confetti(); music.jingle.success();
    showReveal(t);
    await speak(pick(PRAISE), 300, sound(t), 450, wordClip(t));
    if (!still(v)) return;
    await sleep(700);
    hideReveal();
    await maybeSticker(v);
    drawStars();
    if (out.newLetter) await maybeWordsOpened();
    return nextQuestion(v);
  }
  quizPad.clear();
  if (res.unclear) {
    music.jingle.tryAgain(); wiggle($('#quiz-stage'));
    return speak(bn('again'));
  }
  quiz.misses++;
  music.jingle.tryAgain(); wiggle($('#quiz-stage'));
  if (quiz.misses >= 2) {
    // Show the letter faintly so she can trace it and still win.
    quizPad.setGuide(t.toUpperCase());
    return speak(bn('almost'), 200, sound(t), 400, wordClip(t));
  }
  return speak(bn('almost'), 200, sound(t));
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

// ---------- sticker book ----------
enter.stickers = () => {
  const book = $('#sticker-book');
  const have = data.progress.stickers;
  const slots = Math.max(20, Math.ceil((have.length + 1) / 5) * 5);
  book.innerHTML = '';
  for (let i = 0; i < slots; i++) {
    const d = document.createElement('div');
    d.className = 'sticker' + (have[i] ? '' : ' empty');
    d.textContent = have[i] || '⭐';
    book.appendChild(d);
  }
};

// ---------- parent screen ----------
enter.parent = () => renderParent($('#parent-body'), {
  data, persist, rec, loadSamples, speak, audio, music, store, DrawPad,
  resetProgress: () => { data.progress = L.fresh(); persist(); },
});

// ---------- offline support ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('offline mode unavailable', e));
}

// For automated tests only.
window.__app = { data, rec, show, L };

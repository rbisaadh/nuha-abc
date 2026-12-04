// Numbers 1–20, in English or Bangla:
//  1. "নুহা, seven লিখো তো!" — she writes it. Wrong → dotted guide, traced twice.
//  2. Count: seven pictures (tap each to count), then choose 7 from 3 buttons.

import { glyphGuide } from './guide.js';
import { makeDigitRecognizer, checkNumber, showNumber, splitTwo } from './numbers-rec.js';

const MAX = 20;
const THINGS = ['🍎', '⭐', '🐥', '🎈', '🐟', '🌸', '🍓', '⚽', '🐞', '🚗', '🦋', '🍌'];
const DOTS = { oneStart: true, road: true, strict: true };

// Which number next: ones she has never done (in order), then the weakest.
export function pickNumber(p, last, rand = Math.random) {
  for (let n = 1; n <= MAX; n++) if (!(n in p.box)) return n;
  const all = Array.from({ length: MAX }, (_, i) => i + 1).filter(n => n !== last);
  const low = Math.min(...all.map(n => p.box[n]));
  const pool = all.filter(n => p.box[n] <= low + 1);
  return pool[Math.floor(rand() * pool.length)];
}

// Three different answers: the right one and two others nearby (1–20).
export function numberOptions(n, rand = Math.random) {
  const opts = new Set([n]);
  while (opts.size < 3) {
    const d = (1 + Math.floor(rand() * 3)) * (rand() < 0.5 ? -1 : 1);
    const m = n + d;
    if (m >= 1 && m <= MAX) opts.add(m);
  }
  return [...opts].sort(() => rand() - 0.5);
}

export function setupNumbers(S) {
  const { $, speak, sleep, still, confetti, music, data, persist, bn } = S;
  const recs = {}; // lazily built digit recognizers, one per language
  const state = { lang: 'en', n: 0, phase: 'write', busy: false, misses: 0, intro: true, counted: new Set() };
  const pad = new S.DrawPad($('#pad-num'), { idleMs: 1200, onDone: strokes => (pad.tracing ? pad.tracing(strokes) : written(strokes)) });

  const prog = () => {
    const key = state.lang === 'en' ? 'numbersEn' : 'numbersBn';
    return (data.progress[key] ||= { box: {}, last: 0 });
  };
  const rec = () => {
    if (!recs[state.lang]) {
      recs[state.lang] = makeDigitRecognizer(state.lang);
      // her own saved writing
      for (const [d, list] of Object.entries((data.numSamples || {})[state.lang] || {})) for (const s of list) recs[state.lang].add(d, s, 'user');
    }
    return recs[state.lang];
  };
  const learn = (n, strokes) => {
    const digits = String(n);
    const parts = digits.length === 1 ? [strokes] : splitTwo(strokes);
    if (!parts) return;
    const store = ((data.numSamples ||= {})[state.lang] ||= {});
    parts.forEach((s, k) => {
      const small = s.map(st => st.filter((_, i) => i % 2 === 0 || i === st.length - 1).map(([x, y]) => [Math.round(x), Math.round(y)]));
      const list = (store[digits[k]] ||= []);
      list.push(small); if (list.length > 6) list.shift();
      rec().add(digits[k], small, 'user');
    });
  };
  const numClip = n => (state.lang === 'en' ? `en/num_${n}` : `bnn/num_${n}`);
  const shown = n => showNumber(n, state.lang);
  const writePrompt = n => [bn('write_lead'), 120, numClip(n), 120, bn('likho_to')];

  function setPhase(phase) {
    state.phase = phase;
    $('#num-stage').hidden = phase !== 'write';
    $('#count-wrap').hidden = phase !== 'count';
  }

  async function next(v) {
    if (!still(v)) return;
    const p = prog();
    state.n = pickNumber(p, p.last);
    p.last = state.n;
    state.misses = 0; state.busy = false;
    window.__numTarget = state.n; window.__numPhase = 'write';
    const t = $('#num-target');
    t.textContent = shown(state.n); t.classList.toggle('bn', state.lang === 'bn');
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    S.drawStarsFor($('#num-stars'));
    setPhase('write');
    pad.tracing = null; pad.clear(); pad.setDots(null); pad.enabled = true;
    const first = state.intro; state.intro = false;
    await speak(...(first ? [bn('numbers_intro'), 300] : []), ...writePrompt(state.n));
  }

  async function written(strokes) {
    if (state.busy || state.phase !== 'write') return;
    const v = S.visit(), n = state.n;
    const res = checkNumber(rec(), strokes, n);
    window.__numCheck = res;
    state.busy = true; pad.enabled = false;
    if (res.ok) {
      learn(n, strokes);
      confetti(); music.jingle.success();
      await speak(S.pick(S.PRAISE), 200, numClip(n));
      if (still(v)) startCount(v);
      return;
    }
    // Not yet: dots of that number, traced twice.
    state.misses++;
    music.jingle.tryAgain(); S.wiggle($('#num-stage'));
    pad.clear();
    await speak(bn('almost'), 200, numClip(n));
    if (!still(v)) return;
    state.busy = false;
    const traced = await S.traceTwice(pad, glyphGuide(shown(n), state.lang), v, bn('trace_dots'), { dots: DOTS });
    if (traced && still(v)) { music.jingle.success(); startCount(v); }
  }

  // ---- counting ----
  function startCount(v) {
    if (!still(v)) return;
    const n = state.n;
    setPhase('count');
    window.__numPhase = 'count';
    state.counted = new Set(); state.busy = false;
    const thing = THINGS[Math.floor(Math.random() * THINGS.length)];
    const area = $('#count-area');
    area.innerHTML = '';
    for (let i = 0; i < n; i++) {
      const b = document.createElement('button');
      b.textContent = thing;
      b.addEventListener('click', () => {
        if (state.counted.has(i)) return;
        state.counted.add(i);
        const k = state.counted.size;
        b.classList.add('counted');
        b.insertAdjacentHTML('beforeend', `<i>${shown(k)}</i>`);
        speak(numClip(k));
      });
      area.appendChild(b);
    }
    const row = $('#num-options');
    row.innerHTML = ''; row.classList.toggle('bn', state.lang === 'bn');
    for (const m of numberOptions(n)) {
      const b = document.createElement('button');
      b.textContent = shown(m); b.dataset.n = m;
      b.addEventListener('click', () => choose(m, b, v));
      row.appendChild(b);
    }
    speak(bn('count_q'));
  }

  async function choose(m, btn, v) {
    if (state.busy || state.phase !== 'count') return;
    const n = state.n;
    if (m === n) {
      state.busy = true;
      const p = prog();
      p.box[n] = state.misses ? 0 : Math.min(4, (p.box[n] || 0) + 1);
      data.progress.correctTotal++;
      persist();
      btn.classList.add('right');
      confetti(); music.jingle.success();
      S.drawStarsFor($('#num-stars'));
      await speak(numClip(n), 300, S.pick(S.PRAISE), ...S.cheer());
      if (!still(v)) return;
      await sleep(500);
      await S.maybeSticker(v);
      return next(v);
    }
    // Wrong: count them all together, then show the right one.
    state.busy = true; state.misses++;
    prog().box[n] = 0; persist();
    music.jingle.tryAgain();
    btn.classList.remove('wiggle'); void btn.offsetWidth; btn.classList.add('wiggle');
    await speak(bn('count_together'));
    const items = [...$('#count-area').children];
    for (let k = 0; k < items.length; k++) {
      if (!still(v)) return;
      items[k].classList.remove('flash'); void items[k].offsetWidth; items[k].classList.add('flash');
      await speak(numClip(k + 1));
      await sleep(120);
    }
    if (!still(v)) return;
    $(`#num-options button[data-n="${n}"]`)?.classList.add('right');
    state.busy = false;
    speak(bn('pick_num'));
  }

  $('#num-replay').addEventListener('click', () => {
    if (state.phase === 'write') speak(...writePrompt(state.n)); else speak(bn('count_q'));
  });

  return (v, opts = {}) => {
    state.lang = opts.lang === 'bn' ? 'bn' : 'en';
    state.intro = true;
    next(v);
  };
}

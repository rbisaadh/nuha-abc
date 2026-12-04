// দোয়া ও সূরা: choose a dua or a sura; it plays line by line. After each line
// "এবার তুমি বলো!" and a pause long enough for her to say it back. Then the
// Bangla meaning, confetti, and it counts towards stickers.
// Duas: the ElevenLabs Arabic voice (or the parent's own recording).
// Suras: Mishary Alafasy's recitation (or the parent's own recording).

import { DUAS, SURAS } from '../data/duas.js';

export function setupDuas(S) {
  const { $, speak, sleep, still, confetti, music, data, persist, bn } = S;
  const state = { tab: 'dua', item: null, run: 0, intro: { dua: true, sura: true } };
  const prog = () => (data.progress.duas ||= { done: {} });
  const list = () => (state.tab === 'dua' ? DUAS : SURAS);
  const lines = it => (it.verses ? it.verses.map(v => ({ clip: v.clip, text: v.text, sub: v.meaning })) : it.phrases.map((p, i) => ({ clip: it.clips[i], text: p })));

  function drawStrip() {
    const strip = $('#dua-strip');
    strip.innerHTML = '';
    for (const it of list()) {
      const b = document.createElement('button');
      b.dataset.key = it.key;
      b.className = (it === state.item ? 'cur ' : '') + (prog().done[it.key] ? 'done' : '');
      b.innerHTML = `<span class="e">${it.emoji}</span><span class="t">${it.title}</span>`;
      b.addEventListener('click', () => { music.jingle.pop(); open(it, S.visit(), true); });
      strip.appendChild(b);
    }
    document.querySelectorAll('#dua-tabs button').forEach(t => t.classList.toggle('on', t.dataset.tab === state.tab));
  }

  function drawCard(it) {
    const card = $('#dua-card');
    const ls = lines(it);
    card.innerHTML = `<div class="dua-head"><span class="dua-emoji">${it.emoji}</span><span class="dua-title">${it.title}</span></div>
      <div class="dua-lines" dir="rtl">${ls.map((l, i) => `<button class="dua-line" data-i="${i}"><span class="ar">${l.text}</span>${l.sub ? `<small>${l.sub}</small>` : ''}</button>`).join('')}</div>
      ${it.say ? `<p class="dua-say">${it.say}</p>` : ''}
      ${it.meaning ? `<p class="dua-meaning">${it.meaning}</p>` : ''}`;
    card.querySelectorAll('.dua-line').forEach(b => b.addEventListener('click', () => {
      state.run++; // stop the play-through; just this line
      mark(+b.dataset.i, 'playing');
      speak(ls[+b.dataset.i].clip).then(() => mark(-1));
    }));
  }

  function mark(i, cls = 'playing') {
    document.querySelectorAll('#dua-card .dua-line').forEach((b, k) => {
      b.classList.toggle('playing', k === i && cls === 'playing');
      b.classList.toggle('yours', k === i && cls === 'yours');
    });
  }

  // Play the whole dua / sura, with her turn after each line.
  async function playAll(v) {
    const it = state.item, run = ++state.run;
    const ok = () => still(v) && run === state.run && it === state.item;
    const ls = lines(it);
    if (state.intro[state.tab]) { state.intro[state.tab] = false; await speak(bn(state.tab === 'dua' ? 'dua_intro' : 'sura_intro'), 300); }
    if (!ok()) return;
    await speak(it.titleClip, 300, bn('listen'));
    for (let i = 0; i < ls.length; i++) {
      if (!ok()) return;
      mark(i, 'playing');
      const t0 = performance.now();
      await speak(ls[i].clip);
      const took = performance.now() - t0;
      if (!ok()) return;
      mark(i, 'yours');
      window.__duaTurn = i;
      await speak(bn('your_turn'));
      await sleep(Math.min(9000, took + 1500)); // her turn to say it
    }
    if (!ok()) return;
    mark(-1);
    if (it.meaningClip && await S.hasClip(it.meaningClip)) await speak(bn('meaning_is'), 150, it.meaningClip);
    if (!ok()) return;
    prog().done[it.key] = (prog().done[it.key] || 0) + 1;
    data.progress.correctTotal++;
    persist();
    confetti(); music.jingle.success();
    window.__duaDone = it.key;
    drawStrip();
    await speak(S.pick(S.PRAISE));
    if (ok()) await S.maybeSticker(v);
  }

  function open(it, v, play) {
    state.item = it;
    state.run++;
    window.__duaItem = it.key;
    drawStrip();
    drawCard(it);
    if (play) playAll(v);
  }

  function setTab(tab, v) {
    state.tab = tab;
    const it = list().find(x => !prog().done[x.key]) || list()[0];
    open(it, v, true);
  }

  document.querySelectorAll('#dua-tabs button').forEach(t => t.addEventListener('click', () => { music.jingle.pop(); setTab(t.dataset.tab, S.visit()); }));
  $('#dua-play').addEventListener('click', () => playAll(S.visit()));

  return (v, opts = {}) => { setTab(opts.tab === 'sura' ? 'sura' : state.tab, v); };
}

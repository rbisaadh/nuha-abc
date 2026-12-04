// বাংলা বর্ণ: "নুহা, স্বরে অ লিখো তো!" → she traces the dotted letter →
// "স্বরে অ তে অজগর!" with the picture. Then the next letter.

import { BANGLA, SWOR } from '../data/bangla.js';
import { glyphGuide } from './guide.js';

const DOTS = { oneStart: true, road: true, strict: true };
const nameClip = i => `bnl/name_${i}`;
const wordClip = i => `bnl/word_${i}`;

// The whole letter-with-vowel-sign the letter belongs to, so it can bounce
// without breaking the Bangla shaping.
function wordHTML(word, ch) {
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(word)].map(s => s.segment) : [...word];
  let hit = seg.findIndex(g => g.includes(ch));
  if (hit < 0) hit = 0;
  return seg.map((g, i) => (i === hit ? `<b class="hit">${g}</b>` : g)).join('');
}

export function setupBangla(S) {
  const { $, speak, sleep, still, confetti, music, data, persist, bn } = S;
  const state = { idx: 0, busy: false, intro: true };
  const pad = new S.DrawPad($('#pad-bn'), { idleMs: 900, onDone: strokes => pad.tracing?.(strokes) });
  const prog = () => (data.progress.bangla ||= { idx: 0, done: {} });

  function drawStrip() {
    const strip = $('#bn-strip');
    const inSwor = state.idx < SWOR.length;
    const from = inSwor ? 0 : SWOR.length, to = inSwor ? SWOR.length : BANGLA.length;
    strip.innerHTML = '';
    for (let i = from; i < to; i++) {
      const b = document.createElement('button');
      b.textContent = BANGLA[i].ch;
      b.className = (prog().done[BANGLA[i].ch] ? 'done' : '') + (i === state.idx ? ' cur' : '');
      b.addEventListener('click', () => { music.jingle.pop(); go(i, S.visit()); });
      strip.appendChild(b);
    }
    strip.querySelector('.cur')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    document.querySelectorAll('#bn-tabs button').forEach(t => t.classList.toggle('on', (+t.dataset.tab === 0) === inSwor));
  }

  const prompt = i => [bn('write_lead'), 120, nameClip(i), 120, bn('likho_to')];

  async function go(i, v) {
    if (!still(v)) return;
    state.idx = ((i % BANGLA.length) + BANGLA.length) % BANGLA.length;
    state.busy = false;
    const item = BANGLA[state.idx];
    window.__bnTarget = item.ch;
    $('#reveal').hidden = true;
    $('#bn-target').textContent = item.ch;
    drawStrip();
    pad.tracing = null; pad.clear();
    const first = state.intro; state.intro = false;
    const traced = S.traceTwice(pad, glyphGuide(item.ch, 'bn'), v, null, { times: 1, dots: DOTS });
    await speak(...(first ? [bn('bangla_intro'), 300] : []), ...prompt(state.idx));
    const strokes = await traced;
    if (strokes && still(v)) win(state.idx, v);
  }

  async function win(i, v) {
    state.busy = true; pad.enabled = false;
    const item = BANGLA[i];
    prog().done[item.ch] = (prog().done[item.ch] || 0) + 1;
    prog().idx = i + 1;
    data.progress.correctTotal++;
    persist();
    confetti(); music.jingle.success();
    $('#reveal-pair').innerHTML = `<span class="bn-letter">${item.ch}</span>`;
    $('#reveal-pic').textContent = item.emoji || '';
    const w = $('#reveal-word'); w.className = 'word bn-word'; w.innerHTML = wordHTML(item.word, item.ch);
    $('#reveal').hidden = false;
    // "স্বরে অ তে অজগর!"
    await speak(S.pick(S.PRAISE), 300, nameClip(i), 80, bn('te'), 80, wordClip(i), 400, wordClip(i), ...S.cheer());
    if (!still(v)) return;
    await sleep(700);
    $('#reveal').hidden = true; w.className = 'word';
    await S.maybeSticker(v);
    go(i + 1, v);
  }

  $('#bn-replay').addEventListener('click', () => speak(...prompt(state.idx)));
  document.querySelectorAll('#bn-tabs button').forEach(t => t.addEventListener('click', () => { music.jingle.pop(); go(+t.dataset.tab, S.visit()); }));

  return v => { state.intro = true; go(prog().idx || 0, v); };
}

// আরবি হরফ: "নুহা, [আলিফ] লিখো তো!" → she traces the dotted letter (dots start at
// the right, as Arabic is written) → the letter, its name and a word with a picture.

import { ARABIC } from '../data/arabic.js';
import { glyphGuide } from './guide.js';

const DOTS = { oneStart: true, road: true, strict: true };
const nameClip = i => `ar/name_${i}`;
const wordClip = i => `ar/word_${i}`;

export function setupArabic(S) {
  const { $, speak, sleep, still, confetti, music, data, persist, bn } = S;
  const state = { idx: 0, intro: true };
  const pad = new S.DrawPad($('#pad-ar'), { idleMs: 900, onDone: strokes => pad.tracing?.(strokes) });
  const prog = () => (data.progress.arabic ||= { idx: 0, done: {} });

  function drawStrip() {
    const strip = $('#ar-strip');
    strip.innerHTML = '';
    ARABIC.forEach((x, i) => {
      const b = document.createElement('button');
      b.textContent = x.ch;
      b.className = (prog().done[x.ch] ? 'done' : '') + (i === state.idx ? ' cur' : '');
      b.addEventListener('click', () => { music.jingle.pop(); go(i, S.visit()); });
      strip.appendChild(b);
    });
    strip.querySelector('.cur')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }

  const prompt = i => [bn('write_lead'), 120, nameClip(i), 120, bn('likho_to')];

  async function go(i, v) {
    if (!still(v)) return;
    state.idx = ((i % ARABIC.length) + ARABIC.length) % ARABIC.length;
    const item = ARABIC[state.idx];
    window.__arTarget = item.ch;
    $('#reveal').hidden = true;
    $('#ar-target').textContent = item.ch;
    $('#ar-name').textContent = item.bn;
    drawStrip();
    pad.tracing = null; pad.clear();
    const first = state.intro; state.intro = false;
    const traced = S.traceTwice(pad, glyphGuide(item.ch, 'ar'), v, null, { times: 1, dots: DOTS });
    await speak(...(first ? [bn('arabic_intro'), 300] : []), ...prompt(state.idx));
    const strokes = await traced;
    if (strokes && still(v)) win(state.idx, v);
  }

  async function win(i, v) {
    pad.enabled = false;
    const item = ARABIC[i];
    prog().done[item.ch] = (prog().done[item.ch] || 0) + 1;
    prog().idx = i + 1;
    data.progress.correctTotal++;
    persist();
    confetti(); music.jingle.success();
    $('#reveal-pair').innerHTML = `<span class="ar-letter">${item.ch}</span><small class="ar-name">${item.bn}</small>`;
    $('#reveal-pic').textContent = item.emoji || '';
    const w = $('#reveal-word'); w.className = 'word ar-word'; w.dir = 'rtl'; w.textContent = item.word;
    $('#reveal').hidden = false;
    await speak(S.pick(S.PRAISE), 300, nameClip(i), 400, wordClip(i), 400, wordClip(i), ...S.cheer());
    if (!still(v)) return;
    await sleep(700);
    $('#reveal').hidden = true; w.className = 'word'; w.removeAttribute('dir');
    await S.maybeSticker(v);
    go(i + 1, v);
  }

  $('#ar-replay').addEventListener('click', () => speak(...prompt(state.idx)));

  return v => { state.intro = true; go(prog().idx || 0, v); };
}

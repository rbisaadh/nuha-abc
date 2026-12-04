// ফল ও সবজি: "নুহা, এখানে কোনটা tomato?" — three pictures.
// Right: "হ্যাঁ! tomato, tomato এর বাংলা টমেটো!"
// Wrong: "নুহা, এটা cabbage, cabbage এর বাংলা বাঁধাকপি … আবার খুঁজে দেখো!"

import { FRUITS } from '../data/fruits.js';

// Target: never-asked first, then the ones she found hardest; never the same twice in a row.
export function pickFruit(p, last, rand = Math.random) {
  const items = FRUITS.map(f => f.en).filter(e => e !== last);
  const fresh = items.filter(e => !(e in p.box));
  const pool = fresh.length ? fresh : (() => { const low = Math.min(...items.map(e => p.box[e])); return items.filter(e => p.box[e] <= low + 1); })();
  return pool[Math.floor(rand() * pool.length)];
}

// The target plus two different others, in random order.
export function fruitChoices(target, rand = Math.random) {
  const others = FRUITS.map(f => f.en).filter(e => e !== target);
  const pick = [];
  while (pick.length < 2) { const e = others[Math.floor(rand() * others.length)]; if (!pick.includes(e)) pick.push(e); }
  return [target, ...pick].sort(() => rand() - 0.5);
}

export function setupFruits(S) {
  const { $, speak, sleep, still, confetti, music, data, persist, bn } = S;
  const byEn = Object.fromEntries(FRUITS.map(f => [f.en, f]));
  const state = { target: null, busy: false, missed: false, intro: true };
  const prog = () => (data.progress.fruits ||= { box: {}, last: null });
  const en = e => `en/fv_${e}`, bnName = e => `bn/fv_${e}`;
  const ask = t => [bn('which_here'), 150, en(t)];

  async function next(v) {
    if (!still(v)) return;
    const p = prog();
    const t = pickFruit(p, p.last);
    p.last = t;
    state.target = t; state.busy = false; state.missed = false;
    window.__fvTarget = t;
    $('#fv-ask').innerHTML = `এখানে কোনটা <b>${t}</b>?`;
    const row = $('#fv-cards');
    row.innerHTML = '';
    for (const e of fruitChoices(t)) {
      const b = document.createElement('button');
      b.dataset.fv = e;
      b.innerHTML = `${byEn[e].emoji}<small></small>`;
      b.addEventListener('click', () => tap(e, b, v));
      row.appendChild(b);
    }
    const first = state.intro; state.intro = false;
    await speak(...(first ? [bn('fruits_intro'), 300] : []), ...ask(t));
  }

  async function tap(e, btn, v) {
    if (state.busy) return;
    state.busy = true;
    const t = state.target;
    if (e === t) {
      const p = prog();
      p.box[t] = state.missed ? 0 : Math.min(4, (p.box[t] || 0) + 1);
      data.progress.correctTotal++;
      persist();
      btn.classList.add('right');
      btn.querySelector('small').textContent = `${t} · ${byEn[t].bn}`;
      confetti(); music.jingle.success();
      // "হ্যাঁ! tomato, tomato এর বাংলা টমেটো!"
      await speak(bn('yes'), 200, en(t), 300, en(t), 100, bn('er_bangla'), 100, bnName(t), ...S.cheer());
      if (!still(v)) return;
      await sleep(700);
      await S.maybeSticker(v);
      return next(v);
    }
    // Wrong: teach the one she tapped.
    state.missed = true;
    prog().box[t] = 0; persist();
    music.jingle.tryAgain();
    btn.classList.remove('wiggle'); void btn.offsetWidth; btn.classList.add('wiggle', 'wrong');
    btn.querySelector('small').textContent = `${e} · ${byEn[e].bn}`;
    await speak(bn('eta'), 150, en(e), 300, en(e), 100, bn('er_bangla'), 100, bnName(e), 600, bn('look_again'), 200, ...ask(t));
    if (still(v)) state.busy = false;
  }

  $('#fv-replay').addEventListener('click', () => { if (state.target) speak(...ask(state.target)); });

  return v => { state.intro = true; next(v); };
}

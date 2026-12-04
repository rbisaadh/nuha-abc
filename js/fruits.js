// ফল ও সবজি: "নুহা, এখানে কোনটা পেঁয়াজ?" — three moving pictures in a row she can swipe.
// Right: "হ্যাঁ! পেঁয়াজ! পেঁয়াজ এর ইংরেজি onion"
// Wrong: "নুহা, এটা বাঁধাকপি, বাঁধাকপি এর ইংরেজি cabbage … আবার খুঁজে দেখো!"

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
  const ask = t => [bn('which_here'), 150, bnName(t)];

  async function next(v) {
    if (!still(v)) return;
    const p = prog();
    const t = pickFruit(p, p.last);
    p.last = t;
    state.target = t; state.busy = false; state.missed = false;
    window.__fvTarget = t;
    $('#fv-ask').innerHTML = `এখানে কোনটা <b>${byEn[t].bn}</b>?`;
    const row = $('#fv-cards');
    row.innerHTML = '';
    fruitChoices(t).forEach((e, k) => {
      const f = byEn[e];
      const b = document.createElement('button');
      b.dataset.fv = e;
      b.style.setProperty('--k', k);
      b.innerHTML = `<span class="pic${f.still ? ' still' : ''}"><img src="${f.img}" alt="" draggable="false"></span><small></small>`;
      // No picture (e.g. offline before it was saved): show the emoji instead.
      b.querySelector('img').addEventListener('error', ev => { ev.target.replaceWith(document.createTextNode(f.emoji)); }, { once: true });
      b.addEventListener('click', () => tap(e, b, v));
      row.appendChild(b);
    });
    row.scrollLeft = 0;
    row.classList.remove('swiped');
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
      btn.querySelector('small').textContent = `${byEn[t].bn} · ${t}`;
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      confetti(); music.jingle.success();
      // "হ্যাঁ! পেঁয়াজ! পেঁয়াজ এর ইংরেজি onion"
      await speak(bn('yes'), 200, bnName(t), 300, bnName(t), 100, bn('er_english'), 100, en(t), ...S.cheer());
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
    btn.querySelector('small').textContent = `${byEn[e].bn} · ${e}`;
    await speak(bn('eta'), 150, bnName(e), 300, bnName(e), 100, bn('er_english'), 100, en(e), 600, bn('look_again'), 200, ...ask(t));
    if (still(v)) state.busy = false;
  }

  // The little arrow hint goes away once she has swiped.
  $('#fv-cards').addEventListener('scroll', e => { if (e.target.scrollLeft > 20) e.target.classList.add('swiped'); }, { passive: true });
  $('#fv-replay').addEventListener('click', () => { if (state.target) speak(...ask(state.target)); });

  return v => { state.intro = true; next(v); };
}

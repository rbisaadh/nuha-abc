// আমার পরিবার: the parent adds family members in Parent settings (photo, what
// Nuha calls them, and their own voice saying it). Everything stays on this
// iPad (IndexedDB), never online.
// Game: first she meets each person ("নুহা, এটা দাদু … দাদুর নাম …"), then
// "নুহা, দাদু কোনটা?" with 2–3 photos to choose from.

export const famIds = id => ({ photo: `fam/${id}_photo`, call: `fam/${id}_call`, name: `fam/${id}_name` });

// Who to ask: never the same twice in a row; ones she missed come back sooner.
export function pickPerson(people, p, last, rand = Math.random) {
  const ids = people.map(x => x.id).filter(id => id !== last);
  if (!ids.length) return people[0]?.id;
  const low = Math.min(...ids.map(id => p.box[id] || 0));
  const pool = ids.filter(id => (p.box[id] || 0) <= low + 1);
  return pool[Math.floor(rand() * pool.length)];
}

// The person and one or two others, in random order.
export function familyChoices(people, target, rand = Math.random) {
  const others = people.map(x => x.id).filter(id => id !== target).sort(() => rand() - 0.5).slice(0, 2);
  return [target, ...others].sort(() => rand() - 0.5);
}

export function setupFamily(S) {
  const { $, speak, sleep, still, confetti, music, data, persist, bn, store } = S;
  const state = { target: null, busy: false, missed: false, intro: true };
  const prog = () => (data.progress.family ||= { box: {}, met: {}, last: null });
  const people = () => (data.family || []).filter(x => x.call);
  const urls = new Map(); // object URLs for the photos

  async function photo(id) {
    if (urls.has(id)) return urls.get(id);
    const blob = await store.getRecording(famIds(id).photo);
    const url = blob ? URL.createObjectURL(blob) : '';
    urls.set(id, url);
    return url;
  }
  S.forgetFamilyPhoto = id => { if (urls.get(id)) URL.revokeObjectURL(urls.get(id)); urls.delete(id); };

  async function card(person, cls = '') {
    const b = document.createElement('button');
    b.dataset.id = person.id;
    b.className = cls;
    const url = await photo(person.id);
    b.innerHTML = `<span class="pic fam-pic">${url ? `<img src="${url}" alt="" draggable="false">` : '🙂'}</span><small></small>`;
    return b;
  }

  async function next(v) {
    if (!still(v)) return;
    const all = people();
    const row = $('#fam-cards');
    row.innerHTML = '';
    $('#fam-empty').hidden = all.length > 0;
    window.__famTarget = null;
    if (!all.length) {
      $('#fam-ask').textContent = '';
      await speak(bn('fam_empty'));
      return;
    }
    const p = prog();
    const first = state.intro; state.intro = false;
    if (first) await speak(bn('fam_intro'), 200);
    if (!still(v)) return;
    // Meet someone new first.
    const fresh = all.find(x => !p.met[x.id]) || (all.length === 1 ? all[0] : null);
    if (fresh) return meet(fresh, v);
    const t = pickPerson(all, p, p.last);
    p.last = t;
    state.target = t; state.busy = false; state.missed = false;
    window.__famTarget = t;
    const byId = Object.fromEntries(all.map(x => [x.id, x]));
    $('#fam-ask').innerHTML = `<b>${byId[t].call}</b> কোনটা?`;
    for (const [k, id] of familyChoices(all, t).entries()) {
      const b = await card(byId[id]);
      b.style.setProperty('--k', k);
      b.addEventListener('click', () => tap(id, b, v));
      row.appendChild(b);
    }
    row.scrollLeft = 0;
    await speak(...ask(t));
  }

  const ask = t => [bn('write_lead'), 120, famIds(t).call, 120, bn('konta')];

  async function meet(person, v) {
    const row = $('#fam-cards');
    $('#fam-ask').innerHTML = `এটা <b>${person.call}</b>`;
    const b = await card(person, 'meet');
    b.querySelector('small').textContent = person.call;
    row.appendChild(b);
    window.__famMeet = person.id;
    await speak(bn('eta'), 150, famIds(person.id).call, 400, famIds(person.id).name);
    if (!still(v)) return;
    prog().met[person.id] = 1; persist();
    // Tap the photo (or wait a moment) to go on.
    await Promise.race([new Promise(r => b.addEventListener('click', r, { once: true })), sleep(people().length > 1 ? 1800 : 60000)]);
    if (still(v)) { music.jingle.pop(); next(v); }
  }

  async function tap(id, btn, v) {
    if (state.busy) return;
    state.busy = true;
    const t = state.target;
    const byId = Object.fromEntries(people().map(x => [x.id, x]));
    if (id === t) {
      const p = prog();
      p.box[t] = state.missed ? 0 : Math.min(4, (p.box[t] || 0) + 1);
      data.progress.correctTotal++;
      persist();
      btn.classList.add('right');
      btn.querySelector('small').textContent = byId[t].call;
      confetti(); music.jingle.success();
      await speak(bn('yes'), 200, bn('eta'), 120, famIds(t).call, 400, famIds(t).name, ...S.cheer());
      if (!still(v)) return;
      await sleep(600);
      await S.maybeSticker(v);
      return next(v);
    }
    state.missed = true;
    prog().box[t] = 0; persist();
    music.jingle.tryAgain();
    btn.classList.remove('wiggle'); void btn.offsetWidth; btn.classList.add('wiggle', 'wrong');
    btn.querySelector('small').textContent = byId[id]?.call || '';
    await speak(bn('eta'), 120, famIds(id).call, 600, bn('look_again'), 200, ...ask(t));
    if (still(v)) state.busy = false;
  }

  $('#fam-replay').addEventListener('click', () => { if (state.target) speak(...ask(state.target)); });

  return v => { state.intro = true; next(v); };
}

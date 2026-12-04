// Parent screen: progress, recording your own voice, teaching her handwriting,
// and settings. Reached by pressing and holding the ⚙️ on the home screen.

import { LETTERS, BN, WORDS, PHONICS_ORDER, clipId } from '../data/content.js';
import * as L from './lessons.js';
import { BANGLA, NUM_EN, NUM_BN } from '../data/bangla.js';
import { FRUITS } from '../data/fruits.js';
import { ARABIC } from '../data/arabic.js';
import { DUAS, SURAS, PHRASES } from '../data/duas.js';
import { famIds } from './family.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function renderParent(root, app) {
  const { data, persist } = app;
  const p = data.progress;
  root.innerHTML = '';

  // ---- progress ----
  const prog = section(root, 'Nuha’s progress',
    `${L.known(p).length} of 26 sounds known · ${p.correctTotal} right answers · ${p.stickers.length} stickers. ` +
    'Colours: grey = not practised yet, yellow = started, green = known (darker = more solid).');
  const grid = el(prog, 'div', 'progress-grid');
  PHONICS_ORDER.forEach((l, i) => {
    const s = p.letters[l];
    const d = el(grid, 'div', `pg b${s ? s.box : 0}${i >= p.unlocked ? ' locked' : ''}`);
    d.innerHTML = `${l.toUpperCase()}${l}<small>${s ? `✓${s.right} ✗${s.wrong}` : i >= p.unlocked ? 'later' : 'new'}</small>`;
  });

  const more = el(prog, 'p', 'note');
  const bl = p.bangla ? Object.keys(p.bangla.done).length : 0;
  const nk = k => (p[k] ? Object.values(p[k].box).filter(b => b >= 2).length : 0);
  const fv = p.fruits ? Object.values(p.fruits.box).filter(b => b >= 2).length : 0;
  const ar = p.arabic ? Object.keys(p.arabic.done).length : 0;
  const du = p.duas ? Object.keys(p.duas.done).length : 0;
  more.textContent = `বাংলা বর্ণ written: ${bl} of ${BANGLA.length} · numbers known: ${nk('numbersEn')} of 20 (English), ${nk('numbersBn')} of 20 (Bangla) · fruits & vegetables known: ${fv} of ${FRUITS.length} · আরবি হরফ written: ${ar} of ${ARABIC.length} · duas & suras finished: ${du} of ${DUAS.length + SURAS.length}.`;

  familySection(root, app);

  // ---- voices ----
  const voices = section(root, 'Voices',
    'Tap ▶ to listen. Tap ● to record your own voice instead, then ■ to stop. Your recording is used from then on. ' +
    'Letter sounds should be short and pure: “sss”, “mmm”, a quick “b” (not “bee” or “buh”).');
  app.store.listRecordings().then(keys => {
    const mine = new Set(keys || []);
    group(voices, 'Bangla instructions', Object.keys(BN).map(k => [clipId.bn(k), BN[k]]), mine, app);
    group(voices, 'Letter sounds', PHONICS_ORDER.map(l => [clipId.sound(l), `${l.toUpperCase()} ${l} — the sound ${LETTERS[l].sound}`]), mine, app);
    group(voices, 'Letter names (A, B, C…)', Object.keys(LETTERS).map(l => [clipId.name(l), `${l.toUpperCase()}`]), mine, app);
    group(voices, '“A for apple”', Object.keys(LETTERS).map(l => [clipId.word(l), `${l.toUpperCase()} for ${LETTERS[l].word}`]), mine, app);
    group(voices, 'Words', WORDS.map(w => [clipId.cvc(w.word), `${w.word} ${w.emoji}`]), mine, app);
    group(voices, 'বাংলা বর্ণ — names', BANGLA.map((x, i) => [`bnl/name_${i}`, `${x.ch} — ${x.name}`]), mine, app);
    group(voices, 'বাংলা বর্ণ — words', BANGLA.map((x, i) => [`bnl/word_${i}`, `${x.ch} তে ${x.word} ${x.emoji}`]), mine, app);
    group(voices, 'Numbers (English)', NUM_EN.slice(1).map((w, i) => [`en/num_${i + 1}`, `${i + 1} ${w}`]), mine, app);
    group(voices, 'সংখ্যা (বাংলা)', NUM_BN.slice(1).map((w, i) => [`bnn/num_${i + 1}`, `${i + 1} ${w}`]), mine, app);
    group(voices, 'আরবি হরফ — names', ARABIC.map((x, i) => [`ar/name_${i}`, `${x.ch} — ${x.bn}`]), mine, app);
    group(voices, 'আরবি হরফ — words', ARABIC.map((x, i) => [`ar/word_${i}`, `${x.ch} — ${x.word} ${x.emoji}`]), mine, app);
    group(voices, 'Duas — Arabic phrases', PHRASES.map((ph, n) => [`dua/p_${n}`, ph]), mine, app);
    group(voices, 'Duas — Bangla meaning', DUAS.map(d => [d.meaningClip, `${d.emoji} ${d.meaning}`]), mine, app);
    group(voices, 'Duas & suras — titles', [...DUAS, ...SURAS].map(d => [d.titleClip, `${d.emoji} ${d.title}`]), mine, app);
    for (const su of SURAS) group(voices, `${su.title} — verses (recitation: Mishary Alafasy)`, su.verses.map(v => [v.clip, `${v.n}. ${v.text}`]), mine, app);
    group(voices, 'Fruits & vegetables', FRUITS.flatMap(f => [[`en/fv_${f.en}`, `${f.emoji} ${f.en}`], [`bn/fv_${f.en}`, `${f.emoji} ${f.bn}`]]), mine, app);
  });

  // ---- handwriting ----
  const hw = section(root, 'Teach Nuha’s handwriting',
    'Choose a letter, let Nuha write it in the box, then tap Save. A few samples of each letter (capital or small) help the app read her writing. ' +
    'The app also learns automatically when she gets an answer right.');
  const teach = el(hw, 'div', 'teach');
  const letters = el(teach, 'div', 'teach-letters');
  const side = el(teach, 'div');
  const box = el(side, 'div', 'box'); const canvas = el(box, 'canvas');
  const row = el(side, 'div'); row.style.cssText = 'display:flex;gap:8px;margin-top:10px;flex-wrap:wrap';
  const status = el(side, 'p', 'note');
  let sel = 'a';
  const pad = new app.DrawPad(canvas, { idleMs: 600000 });
  const drawLetters = () => {
    letters.innerHTML = '';
    for (const l of Object.keys(LETTERS)) {
      const b = el(letters, 'button', l === sel ? 'sel' : '');
      const n = (data.samples[l] || []).length;
      b.innerHTML = `${l.toUpperCase()}${n ? `<i>${n}</i>` : ''}`;
      b.onclick = () => { sel = l; pad.clear(); status.textContent = ''; drawLetters(); };
    }
  };
  drawLetters();
  btn(row, 'Save', () => {
    if (!pad.strokes.length) return;
    const list = data.samples[sel] || (data.samples[sel] = []);
    list.push(pad.strokes.map(s => s.map(([x, y]) => [Math.round(x), Math.round(y)])));
    if (list.length > 6) list.shift();
    persist(); app.loadSamples(); pad.clear(); drawLetters();
    status.textContent = `Saved. ${sel.toUpperCase()} now has ${list.length} sample(s).`;
  });
  btn(row, 'Clear box', () => pad.clear());
  btn(row, 'Test', () => {
    const r = app.rec.read(pad.strokes);
    status.textContent = r.kind === 'letter' ? `The app reads: ${r.letter.toUpperCase()}`
      : r.kind === 'choose' ? `The app isn't sure: ${r.options.map(x => x.toUpperCase()).join(' or ')}` : 'The app can’t read this.';
  });
  btn(row, 'Delete this letter’s samples', () => {
    delete data.samples[sel]; persist(); app.loadSamples(); drawLetters();
    status.textContent = 'Deleted.';
  }, 'danger');

  // ---- settings ----
  const st = section(root, 'Settings');
  const vol = el(st, 'label');
  vol.innerHTML = 'Music volume <input type="range" min="0" max="1" step="0.05">';
  const range = vol.querySelector('input');
  range.value = data.settings.music;
  range.oninput = () => { data.settings.music = +range.value; app.music.setVolume(+range.value); persist(); };
  const wl = el(st, 'label');
  wl.innerHTML = `<input type="checkbox"> Open the word game now (it opens by itself once she knows ${L.WORDS_AT} sounds)`;
  const cb = wl.querySelector('input');
  cb.checked = !!data.settings.wordsUnlocked;
  cb.onchange = () => { data.settings.wordsUnlocked = cb.checked; persist(); };
  const dz = el(st, 'div'); dz.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-top:10px';
  btn(dz, 'Reset progress and stickers', () => {
    if (confirm('Start Nuha’s progress and stickers from the beginning?')) { app.resetProgress(); renderParent(root, app); }
  }, 'danger');

  // ---- help ----
  const help = section(root, 'Put it on the iPad home screen');
  help.insertAdjacentHTML('beforeend', `<ol class="note">
    <li>Open this page in <b>Safari</b> on the iPad.</li>
    <li>Tap the Share button (square with an arrow), then <b>Add to Home Screen</b>.</li>
    <li>Open it from the home screen once while online. After that it works without internet.</li>
    <li>Tip: Settings → Accessibility → Guided Access lets you lock the iPad to this app.</li></ol>`);

  // ---- version and updates ----
  const up = app.update;
  if (up) {
    const vs = section(root, 'App version', 'The app updates itself when it is online. Updates only download what changed.');
    const line = el(vs, 'p', 'update-line');
    const btn = el(vs, 'button', 'btn');
    btn.textContent = 'Check for update now';
    const draw = () => {
      if (!line.isConnected) { up.listeners.delete(draw); return; }
      line.textContent = up.text();
      if (up.state === 'downloading' && up.total) line.insertAdjacentHTML('beforeend', `<span class="bar-out"><span class="bar-in" style="width:${Math.round(100 * up.done / up.total)}%"></span></span>`);
      btn.textContent = up.ready ? 'Start the new version now' : 'Check for update now';
    };
    up.listeners.add(draw); draw();
    up.check();
    btn.addEventListener('click', () => (up.ready ? location.reload() : up.check()));
  }

  section(root, 'Pictures', 'Fruit and vegetable pictures: Noto Emoji animations by Google (CC BY 4.0) and Fluent Emoji by Microsoft (MIT).');
}

// ---- family: photos, names and your voice, kept only on this iPad ----
function familySection(root, app) {
  const { data, persist, store, audio } = app;
  const fam = section(root, 'আমার পরিবার — family',
    'Add the people Nuha knows. For each: a photo, what she calls them (দাদু, নানু, খালামনি…), and your voice saying it. ' +
    'Optionally also record a sentence like "দাদুর নাম …". Photos and recordings stay only on this iPad — they are never uploaded. ' +
    'If the app is deleted from the iPad, they are deleted too.');
  const listEl = el(fam, 'div', 'fam-list');
  const list = () => (data.family ||= []);
  const save = () => { persist(); draw(); };

  async function setPhoto(person, file) {
    const img = await createImageBitmap(file).catch(() => null);
    if (!img) return alert('Could not read that photo.');
    const side = Math.min(img.width, img.height), out = 600;
    const cv = document.createElement('canvas'); cv.width = cv.height = out;
    // a square from the middle (a little higher, where faces usually are)
    cv.getContext('2d').drawImage(img, (img.width - side) / 2, Math.max(0, (img.height - side) * 0.35), side, side, 0, 0, out, out);
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.85));
    await store.putRecording(famIds(person.id).photo, blob);
    app.shared?.forgetFamilyPhoto?.(person.id);
    draw();
  }

  function recButton(parent, id, label) {
    let recording = null;
    const has = el(parent, 'span', 'mine');
    store.getRecording(id).then(b => { has.textContent = b ? '✓' : ''; });
    const b = btn(parent, `● ${label}`, async () => {
      if (!recording) {
        try { recording = await audio.startRecording(); } catch (e) { alert('Microphone not available: ' + e.message); return; }
        b.textContent = `■ stop`; b.classList.add('on');
      } else {
        const blob = await recording.stop(); recording = null;
        b.textContent = `● ${label}`; b.classList.remove('on');
        await store.putRecording(id, blob);
        audio.forget(id);
        has.textContent = '✓';
        audio.say(id);
      }
    }, 'rec');
    btn(parent, '▶', () => audio.say(id));
  }

  async function draw() {
    listEl.innerHTML = '';
    for (const [i, person] of list().entries()) {
      const row = el(listEl, 'div', 'fam-row');
      const ids = famIds(person.id);
      const ph = el(row, 'label', 'fam-photo');
      const blob = await store.getRecording(ids.photo);
      ph.innerHTML = blob ? `<img alt="">` : '📷<small>photo</small>';
      if (blob) { const u = URL.createObjectURL(blob); ph.querySelector('img').src = u; ph.querySelector('img').onload = () => URL.revokeObjectURL(u); }
      const file = el(ph, 'input'); file.type = 'file'; file.accept = 'image/*'; file.hidden = true;
      file.addEventListener('change', () => file.files[0] && setPhoto(person, file.files[0]));
      const mid = el(row, 'div', 'fam-mid');
      const name = el(mid, 'input', 'fam-call'); name.placeholder = 'দাদু, নানু, আম্মু…'; name.value = person.call || '';
      name.addEventListener('change', () => { person.call = name.value.trim(); persist(); });
      const recs = el(mid, 'div', 'fam-recs');
      recButton(recs, ids.call, `"${person.call || 'দাদু'}"`);
      recButton(recs, ids.name, `"${person.call || 'দাদু'}র নাম …"`);
      const side = el(row, 'div', 'fam-side');
      btn(side, '↑', () => { if (i > 0) { list().splice(i - 1, 0, ...list().splice(i, 1)); save(); } });
      btn(side, '↓', () => { if (i < list().length - 1) { list().splice(i + 1, 0, ...list().splice(i, 1)); save(); } });
      btn(side, '🗑', async () => {
        if (!confirm(`Remove ${person.call || 'this person'}?`)) return;
        for (const k of Object.values(ids)) { await store.deleteRecording(k); audio.forget(k); }
        list().splice(i, 1); save();
      }, 'danger');
    }
  }
  btn(fam, '+ Add a person', () => { list().push({ id: 'p' + Date.now().toString(36), call: '' }); save(); });
  draw();
}

function section(root, title, note) {
  const s = el(root, 'section', 'p');
  el(s, 'h3').textContent = title;
  if (note) el(s, 'p', 'note').textContent = note;
  return s;
}
function el(parent, tag, cls) { const e = document.createElement(tag); if (cls) e.className = cls; parent.appendChild(e); return e; }
function btn(parent, label, fn, cls = '') { const b = el(parent, 'button', `btn ${cls}`); b.textContent = label; b.onclick = fn; return b; }

function group(parent, title, items, mine, app) {
  const d = el(parent, 'details');
  el(d, 'summary').textContent = `${title} (${items.length})`;
  for (const [id, text] of items) {
    const row = el(d, 'div', 'clip');
    row.innerHTML = `<div class="t">${esc(text)}<small>${id}</small></div><span class="mine">${mine.has(id) ? '✓ your voice' : ''}</span>`;
    const tag = row.querySelector('.mine');
    btn(row, '▶', () => app.audio.say(id));
    let recording = null;
    const recBtn = btn(row, '●', async () => {
      if (!recording) {
        try { recording = await app.audio.startRecording(); } catch (e) { alert('Microphone not available: ' + e.message); return; }
        recBtn.textContent = '■'; recBtn.classList.add('on');
      } else {
        const blob = await recording.stop(); recording = null;
        recBtn.textContent = '●'; recBtn.classList.remove('on');
        await app.store.putRecording(id, blob);
        app.audio.forget(id);
        tag.textContent = '✓ your voice';
        app.audio.say(id);
      }
    }, 'rec');
    btn(row, '↺', async () => {
      await app.store.deleteRecording(id);
      app.audio.forget(id);
      tag.textContent = '';
    });
  }
}

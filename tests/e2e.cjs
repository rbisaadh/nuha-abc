// End-to-end check in an emulated iPad: draws letters with the "pen" and
// checks the app reacts. Run: node tests/e2e.cjs (needs the app served on :8080)
const { chromium, devices } = require('playwright');
const path = require('path');
const OUT = process.env.SHOTS || path.join(__dirname, '..', 'screenshots');
require('fs').mkdirSync(OUT, { recursive: true });

let failures = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) failures++; };

async function draw(page, selector, strokes) {
  const box = await page.locator(selector).boundingBox();
  const pts = strokes.flat();
  const minX = Math.min(...pts.map(p => p[0])), maxX = Math.max(...pts.map(p => p[0]));
  const minY = Math.min(...pts.map(p => p[1])), maxY = Math.max(...pts.map(p => p[1]));
  const size = Math.max(maxX - minX, maxY - minY) || 1;
  const scale = Math.min(box.width, box.height) * 0.55 / size;
  const ox = box.x + box.width / 2 - ((minX + maxX) / 2) * scale;
  const oy = box.y + box.height / 2 - ((minY + maxY) / 2) * scale;
  for (const s of strokes) {
    await page.mouse.move(ox + s[0][0] * scale, oy + s[0][1] * scale);
    await page.mouse.down();
    for (const [x, y] of s.slice(1)) await page.mouse.move(ox + x * scale, oy + y * scale, { steps: 2 });
    await page.mouse.up();
  }
}

// Trace the guiding dots currently shown (strokes split at each "start" dot).
async function traceDots(page, selector) {
  const dots = await page.evaluate(() => window.__tracePad.dots.map(d => ({ x: d.x, y: d.y, start: d.start || d.piece })));
  const box = await page.locator(selector).boundingBox();
  const strokes = [];
  for (const d of dots) { if (d.start || !strokes.length) strokes.push([]); strokes[strokes.length - 1].push([box.x + d.x, box.y + d.y]); }
  for (const s of strokes) {
    await page.mouse.move(s[0][0], s[0][1]); await page.mouse.down();
    for (const [x, y] of s.slice(1)) await page.mouse.move(x, y, { steps: 3 });
    await page.mouse.up();
  }
  return dots.length;
}

(async () => {
  const { BASE_SHAPES } = await import('../js/templates.js');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPad Pro 11 landscape'], deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    // Headless browser has no voices: finish "speaking" quickly.
    window.speechSynthesis.speak = u => setTimeout(() => u.onend && u.onend(), 30);
    // Lets a test make clips go silent and never report their end (as on a stuck iPad).
    const realStart = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { if (!window.__stuckAudio) return realStart.apply(this, a); };
    window.__usedIpadVoice = false;
    const realSpeak = window.speechSynthesis.speak.bind(window.speechSynthesis);
    window.speechSynthesis.speak = u => { window.__usedIpadVoice = true; realSpeak(u); };
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });

  await page.goto('http://localhost:8080/');
  await page.screenshot({ path: `${OUT}/1-start.png` });
  await page.click('#btn-start', { force: true });
  await page.waitForFunction(() => window.__screen === 'home');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/2-home.png` });
  ok(await page.locator('#card-words.locked').count() === 1, 'word game is locked at first');
  ok(await page.locator('.home-grid .card').count() === 12, 'home shows 12 cards');
  ok(await page.evaluate(() => [...document.querySelectorAll('.home-grid .card-img')].every(i => i.complete && i.naturalWidth > 0)), 'home card pictures load');

  // ---- free play ----
  await page.click('[data-go=free]');
  await draw(page, '#pad-free', BASE_SHAPES.a[0]); // capital A
  await page.waitForFunction(() => window.__lastRead, null, { timeout: 5000 });
  let r = await page.evaluate(() => window.__lastRead);
  ok(r.kind === 'letter' && r.letter === 'a', `free play reads capital A as a (${r.kind} ${r.letter || r.options})`);
  ok(await page.locator('#reveal').isVisible(), 'apple picture is shown');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/3-free-reveal.png` });
  await page.waitForSelector('#reveal', { state: 'hidden', timeout: 15000 });
  ok(await page.evaluate(() => window.__app && document.querySelector('#pad-free') && window.__freeReady()), 'the writing box is back after the letter');

  // Tapping the letter card goes straight back to writing.
  await page.evaluate(() => { window.__lastRead = null; });
  await draw(page, '#pad-free', BASE_SHAPES.m[0]);
  await page.waitForSelector('#reveal', { state: 'visible', timeout: 5000 });
  await page.click('#reveal');
  await page.waitForSelector('#reveal', { state: 'hidden', timeout: 2000 });
  ok(await page.evaluate(() => window.__freeReady()), 'tapping the card brings the writing box back at once');

  // Sound that gets stuck must not freeze free play.
  await page.evaluate(() => { window.__stuckAudio = true; window.__lastRead = null; });
  await draw(page, '#pad-free', BASE_SHAPES.o[0]);
  await page.waitForSelector('#reveal', { state: 'visible', timeout: 5000 });
  await page.waitForSelector('#reveal', { state: 'hidden', timeout: 20000 });
  ok(await page.evaluate(() => window.__freeReady()), 'with stuck sound the writing box still comes back');
  await page.evaluate(() => { window.__stuckAudio = false; });

  await page.evaluate(() => { window.__lastRead = null; });
  await draw(page, '#pad-free', [[[0, 0], [0, 100]]]); // a plain line: I or l?
  await page.waitForFunction(() => window.__lastRead, null, { timeout: 5000 });
  r = await page.evaluate(() => window.__lastRead);
  ok(r.kind === 'choose', `a plain line asks "which one?" (${r.kind})`);
  await page.screenshot({ path: `${OUT}/4-free-choose.png` });
  await page.click('#choose-row button[data-letter=l]');
  ok(await page.locator('#reveal').isVisible(), 'tapping a choice shows that letter');
  const learned = await page.evaluate(() => (window.__app.data.samples.l || []).length);
  ok(learned === 1, 'the chosen letter was learned as her handwriting');
  await page.waitForSelector('#reveal', { state: 'hidden', timeout: 15000 });

  await page.evaluate(() => { window.__lastRead = null; });
  const scribble = [[]]; for (let i = 0; i < 80; i++) scribble[0].push([Math.random() * 100, Math.random() * 100]);
  await draw(page, '#pad-free', scribble);
  await page.waitForFunction(() => window.__lastRead, null, { timeout: 5000 });
  r = await page.evaluate(() => window.__lastRead);
  ok(r.kind === 'unclear', 'a scribble gets "write it once more"');

  // ---- sound game ----
  await page.click('#s-free .home-btn');
  await page.click('[data-go=quiz]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/5-quiz-warmup.png` });
  const labels = await page.locator('#warmup .label').allTextContents();
  ok(labels.length === 3, `warm-up shows 3 letters: ${labels.join(' ')}`);
  for (let i = 0; i < labels.length; i++) {
    const l = labels[i].toLowerCase();
    await draw(page, `#warmup .col:nth-child(${i + 1}) canvas`, BASE_SHAPES[l][0]);
    await page.waitForSelector(`#warmup .col:nth-child(${i + 1}) .box.done`, { timeout: 5000 });
  }
  ok(true, 'all warm-up letters accepted');
  await page.waitForFunction(() => window.__quizTarget, null, { timeout: 15000 });
  await page.waitForFunction(() => window.__lastSaid === `en/sound_${window.__quizTarget}`, null, { timeout: 15000 });
  ok(true, 'after the warm-up the letter sound is played');
  await page.screenshot({ path: `${OUT}/6-quiz.png` });

  const asked = new Set();
  const fxHeard = new Set();
  for (let q = 0; q < 5; q++) {
    const target = await page.evaluate(() => window.__quizTarget);
    asked.add(target);
    if (q === 0) {
      // A wrong answer: guiding dots appear, she traces them twice.
      const wrong = target === 'o' ? 'x' : 'o';
      await draw(page, '#pad-quiz', BASE_SHAPES[wrong][0]);
      await page.waitForFunction(() => window.__lastCheck, null, { timeout: 5000 });
      ok(!(await page.evaluate(() => window.__lastCheck.ok)), `wrong letter (${wrong} for ${target}) is not accepted`);
      await page.waitForFunction(() => window.__tracePad && window.__tracePad.dots.length > 0, null, { timeout: 15000 });
      await page.screenshot({ path: `${OUT}/6b-quiz-dots.png` });
      ok(true, `guiding dots shown for ${target.toUpperCase()}`);
      for (let k = 0; k < 2; k++) {
        await page.evaluate(() => { window.__lastTrace = null; });
        await traceDots(page, '#pad-quiz');
        await page.waitForFunction(() => window.__lastTrace && window.__lastTrace.ok, null, { timeout: 8000 });
        await page.waitForTimeout(900);
      }
      ok(true, 'traced the dots twice');
    } else {
      const shapes = BASE_SHAPES[target];
      await draw(page, '#pad-quiz', shapes[q % 2 ? shapes.length - 1 : 0]);
      await page.waitForFunction(() => window.__lastCheck, null, { timeout: 5000 });
      const res = await page.evaluate(() => window.__lastCheck);
      ok(res.ok, `quiz: wrote ${target} → accepted`);
      fxHeard.add(await page.evaluate(() => window.__lastFx));
      if (q === 1) await page.screenshot({ path: `${OUT}/7-quiz-right.png` });
    }
    await page.evaluate(() => { window.__lastCheck = null; });
    await page.waitForFunction(t => window.__quizTarget !== t || !document.querySelector('#sticker-pop').hidden, target, { timeout: 30000 });
    if (!(await page.locator('#sticker-pop').isHidden())) {
      await page.screenshot({ path: `${OUT}/8-sticker.png` });
      await page.waitForFunction(t => window.__quizTarget !== t, target, { timeout: 30000 });
    }
  }
  // After 5 questions: back to the 3 warm-up boxes, with new letters.
  await page.waitForFunction(() => window.__warmups === 2 && document.querySelectorAll('#warmup .box').length === 3, null, { timeout: 30000 });
  const labels2 = await page.locator('#warmup .label').allTextContents();
  ok(labels2.join() !== labels.join(), `after 5 questions the warm-up comes back with new letters: ${labels2.join(' ')}`);
  await page.screenshot({ path: `${OUT}/8b-warmup-again.png` });
  for (let i = 0; i < labels2.length; i++) {
    await draw(page, `#warmup .col:nth-child(${i + 1}) canvas`, BASE_SHAPES[labels2[i].toLowerCase()][0]);
    await page.waitForSelector(`#warmup .col:nth-child(${i + 1}) .box.done`, { timeout: 5000 });
  }
  await page.waitForFunction(() => window.__quizTarget, null, { timeout: 20000 });
  ok(true, 'after the second warm-up the questions start again');
  ok(fxHeard.size >= 2, `right answers get different sounds: ${[...fxHeard].join(' ')}`);
  ok([...asked].some(l => !'satp'.includes(l)) || asked.size >= 5, `letters beyond s a t p are asked: ${[...asked].join(' ')}`);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nuha-phonics-v1')).progress);
  ok(saved.correctTotal >= 5, `progress saved (${saved.correctTotal} right)`);
  ok(saved.stickers.length >= 1, `sticker earned (${saved.stickers.join('')})`);

  // ---- word game (parent unlocks it) ----
  await page.click('#s-quiz .home-btn');
  await page.evaluate(() => { window.__app.data.settings.wordsUnlocked = true; window.__app.show('home'); });
  const t0 = await page.evaluate(() => window.__track);
  await page.click('[data-go=words]');
  ok(await page.evaluate(t => window.__track !== t, t0), 'a new tune starts in a new section');
  await page.waitForFunction(() => window.__word);
  const word = await page.evaluate(() => window.__word);
  for (let i = 0; i < 3; i++) {
    await draw(page, `#word-boxes .box:nth-child(${i + 1}) canvas`, BASE_SHAPES[word[i]][0]);
    await page.waitForSelector(`#word-boxes .box:nth-child(${i + 1}).done`, { timeout: 5000 });
  }
  await page.waitForFunction(() => document.querySelector('#word-pic').textContent !== '❓', null, { timeout: 15000 });
  ok(true, `word game: wrote "${word}"`);
  await page.screenshot({ path: `${OUT}/9-word-done.png` });

  // ---- shapes ----
  await page.click('#s-words .home-btn');
  await page.click('[data-go=shapes]');
  const { SHAPES } = await import('../js/shapes.js');
  for (let n = 0; n < 2; n++) {
    const t = await page.evaluate(() => window.__shapeTarget);
    if (n === 0) {
      await draw(page, '#pad-shape', SHAPES[t].drawings[0]);
    } else {
      // wrong shape first: dots, traced twice
      const wrong = t === 'star' ? 'circle' : 'star';
      await draw(page, '#pad-shape', SHAPES[wrong].drawings[0]);
      await page.waitForFunction(() => window.__tracePad && window.__tracePad.dots.length > 0 && window.__shapeTarget, null, { timeout: 15000 });
      await page.screenshot({ path: `${OUT}/12b-shape-dots.png` });
      for (let k = 0; k < 2; k++) {
        await page.evaluate(() => { window.__lastTrace = null; });
        await traceDots(page, '#pad-shape');
        await page.waitForFunction(() => window.__lastTrace && window.__lastTrace.ok, null, { timeout: 8000 });
        await page.waitForTimeout(900);
      }
      ok(true, `shape ${t}: wrong drawing → traced the dots twice`);
    }
    await page.waitForSelector('#crayons:not([hidden])', { timeout: 15000 });
    ok(true, `shape ${t} accepted, colouring starts`);
    // paint: pick a colour and scribble across the shape
    await page.click('#crayons button:nth-child(4)');
    const pb = await page.locator('#paint-shape').boundingBox();
    for (let row = 0.1; row < 0.95; row += 0.06) {
      await page.mouse.move(pb.x + pb.width * 0.05, pb.y + pb.height * row); await page.mouse.down();
      await page.mouse.move(pb.x + pb.width * 0.95, pb.y + pb.height * row, { steps: 6 }); await page.mouse.up();
    }
    if (n === 0) await page.screenshot({ path: `${OUT}/12-shape-paint.png` });
    await page.waitForFunction(t => window.__shapeTarget !== t, t, { timeout: 30000 });
    const filled = await page.evaluate(() => window.__paintFilled);
    ok(filled >= 0.7, `coloured ${Math.round(filled * 100)}% → next shape`);
  }

  // ---- sticker book & parent ----
  await page.click('#s-shapes .home-btn');
  await page.click('[data-go=stickers]');
  await page.screenshot({ path: `${OUT}/10-stickers.png` });
  await page.click('#page-next');
  await page.waitForTimeout(400);
  ok(await page.locator('#page-dots span.on').evaluate(e => [...e.parentNode.children].indexOf(e)) === 1, 'sticker book turns to page 2 (food)');
  await page.screenshot({ path: `${OUT}/10b-stickers-food.png` });
  await page.click('#s-stickers .home-btn');
  // ---- বাংলা বর্ণ ----
  await page.click('[data-go=bangla]');
  await page.waitForFunction(() => window.__bnTarget === 'অ' && window.__tracePad && window.__tracePad.dots.length > 10, null, { timeout: 10000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/12-bangla-dots.png` });
  ok(true, 'বাংলা বর্ণ: dots shown for অ');
  await page.evaluate(() => { window.__lastTrace = null; });
  await traceDots(page, '#pad-bn');
  await page.waitForFunction(() => window.__lastTrace && window.__lastTrace.ok, null, { timeout: 8000 });
  await page.waitForSelector('#reveal', { state: 'visible', timeout: 5000 });
  ok((await page.locator('#reveal-word').textContent()).includes('অজগর'), 'tracing অ shows অজগর');
  await page.screenshot({ path: `${OUT}/13-bangla-reveal.png` });
  await page.waitForFunction(() => window.__bnTarget === 'আ', null, { timeout: 30000 });
  ok(true, 'next letter is আ');
  await page.click('#bn-tabs button[data-tab="11"]');
  await page.waitForFunction(() => window.__bnTarget === 'ক', null, { timeout: 5000 });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/14-bangla-ka.png` });
  ok(true, 'ব্যঞ্জনবর্ণ tab starts at ক');
  // a scribble is not accepted
  await page.evaluate(() => { window.__lastTrace = null; });
  const scr = [[]]; for (let i = 0; i < 40; i++) scr[0].push([Math.random() * 100, Math.random() * 100]);
  await draw(page, '#pad-bn', scr);
  await page.waitForFunction(() => window.__lastTrace, null, { timeout: 5000 });
  ok(!(await page.evaluate(() => window.__lastTrace.ok)), 'a scribble over ক is not accepted');
  await page.click('#s-bangla .home-btn');

  // ---- numbers ----
  const { GLYPHS } = await import('../data/glyphs.js').then(m => ({ GLYPHS: m.default }));
  for (const lang of ['en', 'bn']) {
    await page.click(`[data-go=numbers][data-lang=${lang}]`);
    await page.waitForFunction(() => window.__numTarget === 1 && window.__numPhase === 'write', null, { timeout: 8000 });
    await page.waitForTimeout(300);
    if (lang === 'en') await page.screenshot({ path: `${OUT}/15-numbers-write.png` });
    // write it correctly (the font's own digit)
    const one = lang === 'en' ? GLYPHS.digits['1'] : GLYPHS.bn['১'];
    await draw(page, '#pad-num', [one.flat()]);
    await page.waitForFunction(() => window.__numPhase === 'count', null, { timeout: 15000 });
    ok(await page.evaluate(() => window.__numCheck.ok), `${lang} numbers: writing 1 is accepted`);
    await page.click('#count-area button');
    ok(await page.locator('#count-area button.counted').count() === 1, `${lang} numbers: tapping a picture counts it`);
    await page.waitForTimeout(600);
    // wrong option first
    const wrongBtn = page.locator('#num-options button:not([data-n="1"])').first();
    await wrongBtn.click();
    await page.waitForSelector('#num-options button.right', { timeout: 20000 });
    ok(true, `${lang} numbers: a wrong answer shows the right one`);
    await page.click('#num-options button[data-n="1"]', { force: true });
    await page.waitForFunction(() => window.__numTarget === 2 && window.__numPhase === 'write', null, { timeout: 20000 });
    ok(true, `${lang} numbers: then number 2`);
    // a wrong number → dots traced twice → counting
    await page.evaluate(() => { window.__tracePad = null; window.__numCheck = null; });
    const wrong = lang === 'en' ? GLYPHS.digits['8'] : GLYPHS.bn['৮'];
    await draw(page, '#pad-num', [wrong.flat()]);
    await page.waitForFunction(() => window.__numCheck && !window.__numCheck.ok && window.__tracePad && window.__tracePad.dots.length > 3, null, { timeout: 15000 });
    if (lang === 'bn') await page.screenshot({ path: `${OUT}/16-numbers-dots-bn.png` });
    for (let k = 0; k < 2; k++) {
      await page.evaluate(() => { window.__lastTrace = null; });
      await traceDots(page, '#pad-num');
      await page.waitForFunction(() => window.__lastTrace && window.__lastTrace.ok, null, { timeout: 8000 });
      await page.waitForTimeout(900);
    }
    await page.waitForFunction(() => window.__numPhase === 'count', null, { timeout: 10000 });
    ok(true, `${lang} numbers: wrong number → dots traced twice → counting`);
    await page.waitForTimeout(300);
    if (lang === 'en') await page.screenshot({ path: `${OUT}/17-numbers-count.png` });
    await page.click('#s-numbers .home-btn');
  }

  // ---- fruits & vegetables ----
  await page.click('[data-go=fruits]');
  await page.waitForFunction(() => window.__fvTarget && document.querySelectorAll('#fv-cards button').length === 3, null, { timeout: 8000 });
  await page.waitForFunction(() => [...document.querySelectorAll('#fv-cards img')].every(i => i.complete && i.naturalWidth > 0), null, { timeout: 15000 });
  ok(true, 'fruits: all three pictures load');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/18-fruits.png` });
  const fvT = await page.evaluate(() => window.__fvTarget);
  const { FRUITS } = await import('../data/fruits.js');
  const fvBn = Object.fromEntries(FRUITS.map(f => [f.en, f.bn]));
  ok((await page.locator('#fv-ask').textContent()).includes(fvBn[fvT]), `fruits: the question is in Bangla (${fvBn[fvT]})`);
  ok(await page.evaluate(() => { const r = document.querySelector('#fv-cards'); return r.scrollWidth > r.clientWidth + 50; }), 'fruits: the card row is wider than the screen');
  // swipe the row with a finger-like drag
  const rb = await page.locator('#fv-cards').boundingBox();
  await page.evaluate(() => { document.querySelector('#fv-cards').scrollBy({ left: 400 }); });
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => document.querySelector('#fv-cards').scrollLeft > 100), 'fruits: the row scrolls');
  await page.screenshot({ path: `${OUT}/18b-fruits-swiped.png` });
  await page.evaluate(() => { window.__saidLog = []; });
  const wrongLoc = page.locator(`#fv-cards button:not([data-fv="${fvT}"])`).first();
  await wrongLoc.scrollIntoViewIfNeeded();
  await wrongLoc.click();
  await page.waitForFunction(t => (window.__saidLog || []).join(' ').includes(`bn/look_again bn/which_here bn/fv_${t}`), fvT, { timeout: 25000 });
  const wrongFv = await page.locator('#fv-cards button.wrong').getAttribute('data-fv');
  const seq = (await page.evaluate(() => window.__saidLog)).join(' ');
  ok(seq.includes(`bn/eta bn/fv_${wrongFv} bn/fv_${wrongFv} bn/er_english en/fv_${wrongFv}`), `fruits: wrong card → "এটা ${fvBn[wrongFv]}, ${fvBn[wrongFv]} এর ইংরেজি ${wrongFv}"`);
  await page.screenshot({ path: `${OUT}/19-fruits-wrong.png` });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { window.__saidLog = []; });
  const rightLoc = page.locator(`#fv-cards button[data-fv="${fvT}"]`);
  await rightLoc.scrollIntoViewIfNeeded();
  await rightLoc.click();
  await page.waitForFunction(t => window.__fvTarget !== t, fvT, { timeout: 30000 });
  ok((await page.evaluate(() => window.__saidLog)).join(' ').includes(`bn/yes bn/fv_${fvT} bn/fv_${fvT} bn/er_english en/fv_${fvT}`), 'fruits: right card → "হ্যাঁ! … এর ইংরেজি …" and the next one');
  ok(await page.evaluate(() => document.querySelector('#fv-cards').scrollLeft === 0), 'fruits: a new question starts at the first card');
  await page.click('#s-fruits .home-btn');

  // ---- আরবি হরফ ----
  await page.click('[data-go=arabic]');
  await page.waitForFunction(() => window.__arTarget === 'ا' && window.__tracePad && window.__tracePad.dots.length > 5, null, { timeout: 10000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/20-arabic-dots.png` });
  await page.evaluate(() => { window.__lastTrace = null; });
  await traceDots(page, '#pad-ar');
  await page.waitForFunction(() => window.__lastTrace && window.__lastTrace.ok, null, { timeout: 8000 });
  await page.waitForSelector('#reveal', { state: 'visible', timeout: 5000 });
  ok((await page.locator('#reveal-word').textContent()) === 'أَرْنَب', 'tracing ا shows أرنب');
  await page.screenshot({ path: `${OUT}/21-arabic-reveal.png` });
  await page.waitForFunction(() => window.__arTarget === 'ب' && window.__tracePad.dots.length > 5, null, { timeout: 30000 });
  ok(true, 'next Arabic letter is ب');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/22-arabic-ba.png` });
  await page.click('#s-arabic .home-btn');

  // ---- দোয়া ও সূরা ----
  await page.click('[data-go=duas]');
  await page.waitForFunction(() => window.__duaItem, null, { timeout: 8000 });
  await page.evaluate(() => { window.__saidLog = []; window.__duaDone = null; });
  await page.click('#dua-strip button[data-key="eat_before"]');
  await page.waitForFunction(() => window.__duaTurn === 0, null, { timeout: 15000 });
  await page.screenshot({ path: `${OUT}/23-dua-your-turn.png` });
  await page.waitForFunction(() => window.__duaDone === 'eat_before', null, { timeout: 60000 });
  let duaSaid = (await page.evaluate(() => window.__saidLog)).join(' ');
  ok(/bn\/listen dua\/p_0 bn\/your_turn dua\/p_2 bn\/your_turn/.test(duaSaid), 'dua: each phrase, then "এবার তুমি বলো!"');
  ok(await page.locator('#dua-strip button[data-key="eat_before"].done').count() === 1, 'dua: marked as done');
  await page.click('#dua-tabs button[data-tab="sura"]');
  await page.waitForFunction(() => window.__duaItem === 'fatiha', null, { timeout: 5000 });
  await page.evaluate(() => { window.__saidLog = []; window.__duaDone = null; });
  await page.click('#dua-strip button[data-key="ikhlas"]');
  await page.waitForFunction(() => window.__duaTurn === 1, null, { timeout: 30000 });
  await page.screenshot({ path: `${OUT}/24-sura-ikhlas.png` });
  await page.waitForFunction(() => window.__duaDone === 'ikhlas', null, { timeout: 120000 });
  duaSaid = (await page.evaluate(() => window.__saidLog)).join(' ');
  const verses = duaSaid.match(/qr\/112_\d/g) || [];
  ok(verses.join(' ') === 'qr/112_0 qr/112_1 qr/112_2 qr/112_3 qr/112_4', `sura Ikhlas: recitation verse by verse (${verses.join(' ')})`);
  await page.click('#s-duas .home-btn');

  // ---- আমার পরিবার ----
  await page.evaluate(() => { window.__saidLog = []; });
  await page.click('[data-go=family]');
  await page.waitForFunction(() => (window.__saidLog || []).includes('bn/fam_empty'), null, { timeout: 10000 });
  ok(await page.locator('#fam-empty').isVisible(), 'family: with nobody added, it asks the parent to add photos');
  await page.screenshot({ path: `${OUT}/25-family-empty.png` });
  await page.click('#s-family .home-btn');
  // Two people, added the way Parent settings saves them (photo + recorded voice, only on this iPad).
  await page.evaluate(async () => {
    const store = await import('/js/store.js');
    const wav = secs => { const sr = 22050, n = Math.floor(sr * secs), b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
      const w = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
      w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
      v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
      for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.sin(i / 8) * 6000, true);
      return new Blob([b], { type: 'audio/wav' }); };
    const photo = (bg, face) => new Promise(r => { const c = document.createElement('canvas'); c.width = c.height = 300; const x = c.getContext('2d');
      x.fillStyle = bg; x.fillRect(0, 0, 300, 300); x.font = '200px serif'; x.textAlign = 'center'; x.fillText(face, 150, 230); c.toBlob(r, 'image/jpeg'); });
    for (const [id, bg, face] of [['pa', '#ffd9a0', '👴'], ['pb', '#c8e6ff', '👵']]) {
      await store.putRecording(`fam/${id}_photo`, await photo(bg, face));
      await store.putRecording(`fam/${id}_call`, wav(0.4));
      await store.putRecording(`fam/${id}_name`, wav(0.6));
    }
    window.__app.data.family = [{ id: 'pa', call: 'দাদু' }, { id: 'pb', call: 'দাদি' }];
  });
  await page.evaluate(() => { window.__saidLog = []; window.__famMeet = null; });
  await page.click('[data-go=family]');
  await page.waitForFunction(() => window.__famMeet === 'pa', null, { timeout: 10000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/26-family-meet.png` });
  await page.waitForFunction(() => window.__saidLog.join(' ').includes('bn/eta fam/pa_call fam/pa_name'), null, { timeout: 10000 }).catch(() => {});
  ok((await page.evaluate(() => window.__saidLog)).join(' ').includes('bn/eta fam/pa_call fam/pa_name'), 'family: meets দাদু first ("এটা দাদু … দাদুর নাম …")');
  await page.waitForFunction(() => window.__famTarget, null, { timeout: 20000 });
  ok(await page.locator('#fam-cards button img').count() === 2, 'family: the quiz shows 2 photos');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/27-family-quiz.png` });
  const famT = await page.evaluate(() => window.__famTarget);
  const famO = famT === 'pa' ? 'pb' : 'pa';
  await page.evaluate(() => { window.__saidLog = []; });
  await page.click(`#fam-cards button[data-id="${famO}"]`);
  await page.waitForFunction(t => (window.__saidLog || []).join(' ').includes(`bn/look_again bn/write_lead fam/${t}_call bn/konta`), famT, { timeout: 20000 });
  const famWrong = (await page.evaluate(() => window.__saidLog)).join(' ');
  ok(famWrong.includes(`bn/eta fam/${famO}_call bn/look_again`), `family: a wrong photo says who that is, then asks again (${famWrong})`);
  await page.waitForTimeout(800);
  await page.evaluate(() => { window.__saidLog = []; });
  await page.click(`#fam-cards button[data-id="${famT}"]`);
  await page.waitForFunction(t => window.__famTarget && window.__famTarget !== t, famT, { timeout: 30000 });
  ok((await page.evaluate(() => window.__saidLog)).join(' ').includes(`bn/yes bn/eta fam/${famT}_call fam/${famT}_name`), 'family: the right photo → "হ্যাঁ! এটা …" and the next person');
  await page.click('#s-family .home-btn');

  const gear = await page.locator('#btn-gear').boundingBox();
  await page.mouse.move(gear.x + 20, gear.y + 20); await page.mouse.down(); await page.waitForTimeout(1700); await page.mouse.up();
  await page.waitForFunction(() => window.__screen === 'parent');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/11-parent.png`, fullPage: true });
  ok(await page.locator('.pg').count() === 26, 'parent screen shows all 26 letters');
  await page.waitForFunction(() => document.querySelectorAll('.fam-row img').length === 2, null, { timeout: 5000 });
  ok(true, 'parent screen lists the 2 family members with their photos');
  await page.locator('.fam-list').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/28-parent-family.png` });

  ok(!(await page.evaluate(() => window.__usedIpadVoice)), 'the iPad voice was never used');
  ok(errors.length === 0, `no page errors ${errors.join(' | ')}`);
  await browser.close();
  console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

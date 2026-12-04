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
  const dots = await page.evaluate(() => window.__tracePad.dots.map(d => ({ x: d.x, y: d.y, start: d.start })));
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
  const gear = await page.locator('#btn-gear').boundingBox();
  await page.mouse.move(gear.x + 20, gear.y + 20); await page.mouse.down(); await page.waitForTimeout(1700); await page.mouse.up();
  await page.waitForFunction(() => window.__screen === 'parent');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/11-parent.png`, fullPage: true });
  ok(await page.locator('.pg').count() === 26, 'parent screen shows all 26 letters');

  ok(!(await page.evaluate(() => window.__usedIpadVoice)), 'the iPad voice was never used');
  ok(errors.length === 0, `no page errors ${errors.join(' | ')}`);
  await browser.close();
  console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

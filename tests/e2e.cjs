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

(async () => {
  const { BASE_SHAPES } = await import('../js/templates.js');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPad Pro 11 landscape'], deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    // Headless browser has no voices: finish "speaking" quickly.
    window.speechSynthesis.speak = u => setTimeout(() => u.onend && u.onend(), 30);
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
  await page.screenshot({ path: `${OUT}/6-quiz.png` });

  for (let q = 0; q < 5; q++) {
    const target = await page.evaluate(() => window.__quizTarget);
    // First answer wrong on purpose once, to see the "almost" path.
    if (q === 0) {
      const wrong = target === 'o' ? 'x' : 'o';
      await draw(page, '#pad-quiz', BASE_SHAPES[wrong][0]);
      await page.waitForFunction(() => window.__lastCheck, null, { timeout: 5000 });
      ok(!(await page.evaluate(() => window.__lastCheck.ok)), `wrong letter (${wrong} for ${target}) is not accepted`);
      await page.evaluate(() => { window.__lastCheck = null; });
      await page.waitForTimeout(300);
    }
    // Use her "small" letter form when there is one, to test both cases.
    const shapes = BASE_SHAPES[target];
    await draw(page, '#pad-quiz', shapes[shapes.length - 1]);
    await page.waitForFunction(() => window.__lastCheck, null, { timeout: 5000 });
    const res = await page.evaluate(() => window.__lastCheck);
    ok(res.ok, `quiz: wrote ${target} → accepted`);
    if (q === 0) await page.screenshot({ path: `${OUT}/7-quiz-right.png` });
    await page.evaluate(() => { window.__lastCheck = null; });
    await page.waitForFunction(t => window.__quizTarget !== t || !document.querySelector('#sticker-pop').hidden, target, { timeout: 20000 });
    if (!(await page.locator('#sticker-pop').isHidden())) {
      await page.screenshot({ path: `${OUT}/8-sticker.png` });
      await page.waitForFunction(t => window.__quizTarget !== t, target, { timeout: 20000 });
    }
  }
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('nuha-phonics-v1')).progress);
  ok(saved.correctTotal >= 5, `progress saved (${saved.correctTotal} right)`);
  ok(saved.stickers.length >= 1, `sticker earned (${saved.stickers.join('')})`);

  // ---- word game (parent unlocks it) ----
  await page.click('#s-quiz .home-btn');
  await page.evaluate(() => { window.__app.data.settings.wordsUnlocked = true; window.__app.show('home'); });
  await page.click('[data-go=words]');
  await page.waitForFunction(() => window.__word);
  const word = await page.evaluate(() => window.__word);
  for (let i = 0; i < 3; i++) {
    await draw(page, `#word-boxes .box:nth-child(${i + 1}) canvas`, BASE_SHAPES[word[i]][0]);
    await page.waitForSelector(`#word-boxes .box:nth-child(${i + 1}).done`, { timeout: 5000 });
  }
  await page.waitForFunction(() => document.querySelector('#word-pic').textContent !== '❓', null, { timeout: 15000 });
  ok(true, `word game: wrote "${word}"`);
  await page.screenshot({ path: `${OUT}/9-word-done.png` });

  // ---- sticker book & parent ----
  await page.click('#s-words .home-btn');
  await page.click('[data-go=stickers]');
  await page.screenshot({ path: `${OUT}/10-stickers.png` });
  await page.click('#s-stickers .home-btn');
  const gear = await page.locator('#btn-gear').boundingBox();
  await page.mouse.move(gear.x + 20, gear.y + 20); await page.mouse.down(); await page.waitForTimeout(1700); await page.mouse.up();
  await page.waitForFunction(() => window.__screen === 'parent');
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${OUT}/11-parent.png`, fullPage: true });
  ok(await page.locator('.pg').count() === 26, 'parent screen shows all 26 letters');

  ok(errors.length === 0, `no page errors ${errors.join(' | ')}`);
  await browser.close();
  console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

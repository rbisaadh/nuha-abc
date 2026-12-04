// Checks that a new version reaches the iPad: it downloads only what changed,
// switches over by itself, and an update that gets cut off carries on later.
// Run: node tests/update.e2e.cjs   (no server needed)
const { chromium, devices } = require('playwright');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const APP = path.join(__dirname, '..');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'nuha-update-'));
const PORT = 8091;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain' };

let failed = 0;
const ok = (c, msg) => { console.log(`${c ? 'PASS' : 'FAIL'} ${msg}`); if (!c) failed++; };

// Make a copy of the app with a change, and build its file list.
function version(name, change) {
  const dir = path.join(TMP, name);
  fs.cpSync(APP, dir, { recursive: true, filter: s => !/node_modules|screenshots|\.git(\/|$)/.test(path.relative(APP, s)) });
  change(dir);
  execFileSync('node', [path.join(dir, 'tools/build-precache.js')]);
  return { dir, manifest: JSON.parse(fs.readFileSync(path.join(dir, 'precache.json'), 'utf8')) };
}
const edit = (dir, f, fn) => fs.writeFileSync(path.join(dir, f), fn(fs.readFileSync(path.join(dir, f), 'utf8')));
const mark = tag => dir => edit(dir, 'index.html', s => s.replace(/<p class="sub">[^<]*<\/p>/, `<p class="sub">${tag}</p>`));

const A = version('A', mark('VERSION-A'));
const B = version('B', dir => { mark('VERSION-B')(dir); edit(dir, 'js/music.js', s => s + '\n// changed in B\n'); });
const AUDIO = Object.keys(B.manifest.files).filter(f => f.startsWith('audio/bn/')).slice(0, 40);
const C = version('C', dir => { mark('VERSION-C')(dir); for (const f of AUDIO) fs.appendFileSync(path.join(dir, f), Buffer.from([0])); });

// A server like GitHub Pages (browsers may keep files for 10 minutes).
let root = A.dir, slow = 0, log = [];
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  log.push(p.slice(1));
  setTimeout(() => {
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' });
    res.end(fs.readFileSync(file));
  }, slow);
}).listen(PORT);

const changedFiles = (from, to) => Object.keys(to.manifest.files).filter(f => from.manifest.files[f] !== to.manifest.files[f]);
const fetchedAppFiles = () => [...new Set(log)].filter(f => f && !['sw.js', 'precache.json'].includes(f));

(async () => {
  const userDir = path.join(TMP, 'ipad');
  const launch = () => chromium.launchPersistentContext(userDir, { ...devices['iPad Pro 11 landscape'], deviceScaleFactor: 1 });
  const sub = page => page.locator('#s-start .sub').textContent();
  const waitVersion = (page, v) => page.waitForFunction(v => window.__update && window.__update.version === v, v.manifest.version, { timeout: 60000 });

  // 1. First visit: version A is saved for offline use.
  let ctx = await launch();
  let page = await ctx.newPage();
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 60000 });
  await page.reload();
  await waitVersion(page, A);
  ok((await sub(page)) === 'VERSION-A', 'first visit shows version A');
  ok((await page.locator('#app-version').textContent()).includes(A.manifest.version), `start screen shows the version (${A.manifest.version})`);

  // 2. Version B is published: only the changed files are downloaded, and it switches by itself.
  root = B.dir; log = [];
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#s-start .sub')?.textContent === 'VERSION-B', null, { timeout: 60000 });
  await waitVersion(page, B);
  ok(true, 'version B shows up by itself (no manual refresh)');
  const want = changedFiles(A, B).map(f => (f === './' ? 'index.html' : f));
  const got = fetchedAppFiles();
  ok(got.every(f => want.includes(f)), `B downloads only what changed: ${got.join(', ')}`);

  // 3. Version C changes 40 sound files; the iPad closes the app halfway through.
  root = C.dir; log = []; slow = 120;
  await page.reload();
  await page.waitForFunction(() => window.__update && window.__update.state === 'downloading', null, { timeout: 30000 });
  const tStart = Date.now();
  while (fetchedAppFiles().filter(f => AUDIO.includes(f)).length < 15 && Date.now() - tStart < 30000) await page.waitForTimeout(100);
  const before = fetchedAppFiles().filter(f => AUDIO.includes(f)).length;
  await ctx.close(); // the iPad stops the app
  ok(before >= 15 && before < AUDIO.length, `update was cut off after ${before} of ${AUDIO.length} changed files`);

  // Opened again later: it carries on, and C shows up.
  slow = 0; log = [];
  ctx = await launch();
  page = await ctx.newPage();
  if (process.env.DEBUG) {
    await page.goto(`http://localhost:${PORT}/nothing-here`);
    console.log(await page.evaluate(async () => Promise.all((await caches.keys()).map(async k => { const c = await caches.open(k); const h = await c.match('sw-hashes.json'); return [k, (await c.keys()).length, h ? Object.keys(await h.json()).length : 'no hashes']; }))));
    log = [];
  }
  await page.goto(`http://localhost:${PORT}/`);
  await page.waitForFunction(() => document.querySelector('#s-start .sub')?.textContent === 'VERSION-C', null, { timeout: 60000 });
  await waitVersion(page, C);
  const again = fetchedAppFiles().filter(f => AUDIO.includes(f)).length;
  ok(again <= AUDIO.length - before + 12, `after reopening, only the rest was downloaded (${again} files, not ${AUDIO.length})`);

  // 4. Offline: still works.
  await ctx.setOffline(true);
  await page.reload();
  ok((await sub(page)) === 'VERSION-C', 'works offline after the update');
  await ctx.setOffline(false);

  // 5. Parent screen shows the version line and the button.
  await page.click('#btn-start', { force: true });
  await page.waitForFunction(() => window.__screen === 'home');
  await page.evaluate(() => window.__app && window.__app.show('parent'));
  await page.waitForTimeout(1500);
  const line = await page.locator('.update-line').textContent();
  ok(line.includes(C.manifest.version) && /up to date/.test(line), `parent screen: "${line}"`);
  ok(await page.locator('.update-line + .btn').count() === 1, 'parent screen has the update button');
  await page.locator('.update-line').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(APP, 'screenshots', '30-parent-version.png') });

  await ctx.close();
  server.close();
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(1); });

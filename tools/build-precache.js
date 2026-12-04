// Writes precache.json: every file the app needs offline, with a short hash of
// each, and stamps the same version into sw.js (so the iPad sees a new version
// and downloads only the files whose hash changed).
// Run before publishing: node tools/build-precache.js
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const include = ['index.html', 'manifest.json', 'css', 'js', 'data', 'audio', 'icons', 'fonts', 'img'];
const paths = [];
function walk(p) {
  const s = statSync(p);
  if (s.isDirectory()) for (const f of readdirSync(p).sort()) walk(join(p, f));
  else paths.push(relative(root, p));
}
for (const i of include) { try { walk(join(root, i)); } catch { /* missing folder */ } }

const sha = buf => createHash('sha1').update(buf).digest('hex').slice(0, 12);
const files = { './': sha(readFileSync(join(root, 'index.html'))) };
for (const p of paths) files[p] = sha(readFileSync(join(root, p)));
const all = sha(JSON.stringify(files));
const day = new Date().toISOString().slice(0, 10);

// Keep the same version if nothing changed, so a rebuild alone doesn't make the iPad update.
const swPath = join(root, 'sw.js');
const sw = readFileSync(swPath, 'utf8');
const old = (sw.match(/const VERSION = '([^']*)'/) || [])[1] || '';
const version = old.endsWith('.' + all.slice(0, 8)) ? old : `${day}.${all.slice(0, 8)}`;

writeFileSync(join(root, 'precache.json'), JSON.stringify({ version, files }, null, 1) + '\n');
writeFileSync(swPath, sw.replace(/const VERSION = '[^']*'/, `const VERSION = '${version}'`));
console.log(`precache.json: ${Object.keys(files).length} files, version ${version}`);

// Writes precache.json: the list of files the app needs to work offline.
// Run after adding or changing files: node tools/build-precache.js
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const include = ['index.html', 'manifest.json', 'css', 'js', 'data', 'audio', 'icons', 'fonts', 'img'];
const files = ['./'];
function walk(p) {
  const s = statSync(p);
  if (s.isDirectory()) for (const f of readdirSync(p).sort()) walk(join(p, f));
  else files.push(relative(root, p));
}
for (const i of include) { try { walk(join(root, i)); } catch { /* missing folder */ } }
writeFileSync(join(root, 'precache.json'), JSON.stringify(files, null, 1) + '\n');
console.log(`precache.json: ${files.length} files`);

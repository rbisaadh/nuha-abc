// Downloads the moving pictures for the home screen cards into img/home/
// (Noto Emoji animations by Google, CC BY 4.0 — see img/fv/CREDITS.txt).
// Usage: node tools/get-home-pictures.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const ROOT = new URL('..', import.meta.url).pathname;
export const HOME_PICS = { free: '270f', quiz: '1f442', words: '1f431', shapes: '1f48e', family: '1fac2', duas: '1f932', stickers: '2b50' };

for (const [name, cp] of Object.entries(HOME_PICS)) {
  const file = `${ROOT}img/home/${name}.webp`;
  execFileSync('curl', ['-sSfL', '-o', file, `https://fonts.gstatic.com/s/e/notoemoji/latest/${cp}/512.webp`]);
  // transparent background colour (see tools/get-fruit-pictures.mjs)
  const buf = readFileSync(file), anim = buf.indexOf('ANIM');
  if (anim > 0) { buf.fill(0, anim + 8, anim + 12); writeFileSync(file, buf); }
  console.log(name);
}

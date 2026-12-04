// Downloads the recitation for the suras (Mishary Alafasy, verse by verse,
// from everyayah.com) into audio/qr/<sura>_<verse>.mp3.
// Usage: node tools/get-recitation.mjs
import { execFileSync } from 'node:child_process';
import { SURAS } from '../data/duas.js';

const ROOT = new URL('..', import.meta.url).pathname;
const pad = (n, k = 3) => String(n).padStart(k, '0');
for (const s of SURAS) {
  for (const v of s.verses) {
    const url = `https://everyayah.com/data/Alafasy_128kbps/${pad(v.src[0])}${pad(v.src[1])}.mp3`;
    // curl, so it works behind a proxy too
    execFileSync('curl', ['-sSfL', '-o', `${ROOT}audio/${v.clip}.mp3`, url]);
    console.log(v.clip);
  }
}

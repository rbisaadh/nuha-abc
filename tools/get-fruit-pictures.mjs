// Downloads the pictures for ফল ও সবজি into img/fv/.
// Moving pictures: Google's animated Noto emoji (CC BY 4.0), 512 px.
// The four with no animated version: Microsoft Fluent 3D emoji (MIT), moved with CSS.
//
// Usage: node tools/get-fruit-pictures.mjs
import { writeFileSync } from 'node:fs';
import { FRUITS } from '../data/fruits.js';

const ROOT = new URL('..', import.meta.url).pathname;
const FLUENT = { banana: 'Banana', coconut: 'Coconut', eggplant: 'Eggplant', chili: 'Hot pepper' };
const cp = e => [...e].map(c => c.codePointAt(0).toString(16)).filter(c => c !== 'fe0f').join('_');

for (const f of FRUITS) {
  let url, file;
  if (FLUENT[f.en]) {
    const n = FLUENT[f.en];
    url = `https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/${encodeURIComponent(n)}/3D/${n.toLowerCase().replace(/ /g, '_')}_3d.png`;
    file = `img/fv/${f.en}.png`;
  } else {
    url = `https://fonts.gstatic.com/s/e/notoemoji/latest/${cp(f.emoji)}/512.webp`;
    file = `img/fv/${f.en}.webp`;
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${f.en}: ${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  // Animated WebP has a background colour (white here) that some browsers paint
  // behind the picture: make it transparent, so the card colour shows through.
  const anim = buf.indexOf('ANIM');
  if (file.endsWith('.webp') && anim > 0) buf.fill(0, anim + 8, anim + 12);
  writeFileSync(ROOT + file, buf);
  console.log(file);
}

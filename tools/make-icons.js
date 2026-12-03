// Renders the app icon to PNG with the preinstalled browser.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const html = `<html><body style="margin:0"><div id=i style="width:512px;height:512px;display:flex;flex-direction:column;align-items:center;justify-content:center;
 background:linear-gradient(160deg,#ffd6e5,#e6e0ff);font-family:'Arial Rounded MT Bold',Arial,sans-serif">
 <div style="font-size:150px;line-height:1">🍎</div>
 <div style="font-size:190px;font-weight:900;line-height:1;color:#7b5cff;letter-spacing:6px">A<span style="color:#ff5d8f">a</span></div></div></body></html>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 512, height: 512 } });
await p.setContent(html);
for (const s of [512, 192, 180]) {
  await p.setViewportSize({ width: 512, height: 512 });
  await p.locator('#i').screenshot({ path: `icons/icon-${s}.png`, scale: 'css' });
}
await b.close();

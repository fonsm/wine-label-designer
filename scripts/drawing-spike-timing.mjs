// Times the "Photo to drawing" filter (quality spike, docs/specs/editor.md) on a label-size photo,
// at normal speed and with the CPU slowed 4× (as in the performance budget). Development only.
// Run: node scripts/drawing-spike-timing.mjs [--sheets <folder>] [photo.jpg ...]
// --sheets writes <photo>-sheet.png per photo: the photo and its three drawings side by side.
// Without photos it uses a repeatable stand-in photo. Photos are read locally and handed to the
// page as data: URLs; nothing is sent anywhere. PW_CHANNEL=chrome uses Google Chrome.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};
const SLOWDOWNS = [1, 4];
const args = process.argv.slice(2);
const sheetsAt = args.indexOf('--sheets');
const sheetsDir = sheetsAt >= 0 ? args.splice(sheetsAt, 2)[1] : undefined;
const photos = args;

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const address = server.httpServer?.address();
if (!address || typeof address === 'string') throw new Error('Vite server has no port');

const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: process.env.PW_CHANNEL },
);
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error));
  await page.goto(`http://127.0.0.1:${String(address.port)}/src/drawing/spike.html`);
  await page.waitForFunction(() => 'drawingSpike' in globalThis);
  const cdp = await page.context().newCDPSession(page);
  const sources = photos.length > 0 ? photos : [undefined];
  for (const path of sources) {
    const dataUrl = path
      ? `data:${TYPES[extname(path).toLowerCase()] ?? 'image/jpeg'};base64,${readFileSync(path).toString('base64')}`
      : undefined;
    if (sheetsDir && dataUrl) {
      const png = await page.evaluate((url) => globalThis.drawingSpike.sheet(url), dataUrl);
      const out = join(sheetsDir, `${basename(path, extname(path))}-sheet.png`);
      writeFileSync(out, Buffer.from(png.split(',')[1], 'base64'));
      console.log(`wrote ${out}`);
    }
    for (const rate of SLOWDOWNS) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate });
      const result = await page.evaluate((url) => globalThis.drawingSpike.bench(url), dataUrl);
      const label = `${path ?? 'stand-in photo'} (${String(result.width)}×${String(result.height)} px), CPU ${String(rate)}× slower`;
      console.log(label);
      for (const level of result.levels)
        console.log(
          `  ${level.detail.padEnd(6)} filter ${level.filterMs.toFixed(0).padStart(5)} ms  + PNG ${level.pngMs.toFixed(0).padStart(4)} ms  = ${(level.filterMs + level.pngMs).toFixed(0).padStart(5)} ms  (${level.verdict})`,
        );
    }
  }
} finally {
  await browser.close();
  await server.close();
}

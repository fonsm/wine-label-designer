// Renders and checks the label studio's candidates (design-studio/candidates/<id>/v<n>/): writes
// preview.png, preview-stress.png (with long buyer texts), preview-photo.png (a template with a
// photo spot: with a sample photo and its filter) and report.json into each version's folder, and fails (exit code 1) if any candidate breaks a hard check. See
// docs/specs/design-studio.md. Run: npm run studio:render
// Uses the Vite dev server and Playwright's Chromium; PW_CHANNEL=chrome uses Google Chrome (Macs
// without a Playwright Chromium build), CHROME_PATH a browser at that path (Claude Code's cloud).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const address = server.httpServer?.address();
if (!address || typeof address === 'string') throw new Error('Vite server has no port');

const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: process.env.PW_CHANNEL },
);
let failed = 0;
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error));
  await page.goto(`http://127.0.0.1:${String(address.port)}/src/studio/render.html`);
  const results = await page.evaluate(() => globalThis.studio);
  for (const { dir, checksum, preview, stressPreview, photoPreview, issues } of results) {
    const png = (dataUrl) => Buffer.from(dataUrl.split(',')[1], 'base64');
    writeFileSync(`${root}${dir}/preview.png`, png(preview));
    writeFileSync(`${root}${dir}/preview-stress.png`, png(stressPreview));
    if (photoPreview) writeFileSync(`${root}${dir}/preview-photo.png`, png(photoPreview));
    const report = { checksum, passed: issues.length === 0, issues };
    writeFileSync(`${root}${dir}/report.json`, `${JSON.stringify(report, null, 2)}\n`);
    console.log(`${issues.length === 0 ? 'PASS' : 'FAIL'} ${dir}`);
    for (const issue of issues) console.log(`  - [${issue.code}] ${issue.message}`);
    if (issues.length > 0) failed += 1;
  }
  console.log(`${String(results.length)} candidate version(s) rendered, ${String(failed)} failed.`);
} finally {
  await browser.close();
  await server.close();
}
process.exitCode = failed > 0 ? 1 : 0;

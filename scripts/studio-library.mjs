// Puts the owner's approved candidates into the occasion library (src/templates/data/library/,
// docs/specs/templates-and-graphics.md): the design as approved, and a first draft in each other
// label size of the shop's bottles (src/studio/resize.ts). A file that is there already is never
// overwritten: the drafts are corrected by hand. Then every library template is drawn and checked
// like a shop's idea (src/studio/shopCheck.ts: the hard checks, and whether every text fits, also
// the long buyer texts); previews go to design-studio/library/ (git-ignored), to look at each one.
// Exit code 1 if any check fails. Run: npm run studio:library (PW_CHANNEL=chrome on macOS 13)
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

/** The shop's label sizes, the size the templates are designed at first. */
const SIZES = [
  { widthMm: 90, heightMm: 120 },
  { widthMm: 90, heightMm: 110 },
  { widthMm: 90, heightMm: 100 },
];

const root = fileURLToPath(new URL('../', import.meta.url));
const candidatesDir = `${root}design-studio/candidates`;
const previewDir = `${root}design-studio/library`;
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const folderOf = ({ widthMm, heightMm }) =>
  `${root}src/templates/data/library/${String(widthMm)}x${String(heightMm)}`;

/** The newest version of each candidate that is approved or in the library. */
function approved() {
  return readdirSync(candidatesDir).flatMap((id) => {
    const newest = readdirSync(`${candidatesDir}/${id}`)
      .map((name) => /^v(\d+)$/.exec(name)?.[1])
      .filter((version) => version !== undefined)
      .map(Number)
      .sort((a, b) => b - a)[0];
    if (newest === undefined) return [];
    const dir = `${candidatesDir}/${id}/v${String(newest)}`;
    const candidate = json(`${dir}/candidate.json`);
    const inLibrary = existsSync(`${folderOf(SIZES[0])}/${id}.json`);
    if (candidate.status !== 'approved' && !inLibrary) return [];
    return [{ id, dir, candidate, design: json(`${dir}/design.json`) }];
  });
}

const server = await createServer({ server: { port: 0, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const address = server.httpServer?.address();
if (!address || typeof address === 'string') throw new Error('Vite server has no port');
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL });
let failed = 0;
try {
  const { resizeHeight } = await server.ssrLoadModule('/src/studio/resize.ts');
  const items = [];
  for (const { id, candidate, design } of approved()) {
    const details = { ...candidate };
    delete details.status;
    delete details.photoFilter;
    // Each draft starts from the next higher label, so corrections made by hand there carry over.
    let higher = design;
    for (const labelSize of SIZES) {
      const path = `${folderOf(labelSize)}/${id}.json`;
      if (!existsSync(path)) {
        mkdirSync(folderOf(labelSize), { recursive: true });
        const draft = labelSize === SIZES[0] ? design : resizeHeight(higher, labelSize.heightMm);
        writeFileSync(path, `${JSON.stringify(draft, null, 2)}\n`);
        console.log(`NEW  ${path.slice(root.length)}`);
      }
      higher = json(path);
      const dir = `${id}-${String(labelSize.widthMm)}x${String(labelSize.heightMm)}`;
      items.push({
        dir,
        details,
        design: json(path),
        labelSize,
        photoFilter: candidate.photoFilter,
        related: [],
      });
    }
  }
  mkdirSync(previewDir, { recursive: true });
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error));
  await page.goto(`http://127.0.0.1:${String(address.port)}/src/studio/shop-check.html`);
  await page.waitForFunction(() => 'checkShopIdeas' in globalThis);
  for (const item of items) {
    const [result] = await page.evaluate((list) => globalThis.checkShopIdeas(list, []), [item]);
    const png = (dataUrl) => Buffer.from(dataUrl.split(',')[1], 'base64');
    writeFileSync(`${previewDir}/${item.dir}.png`, png(result.preview));
    writeFileSync(`${previewDir}/${item.dir}-stress.png`, png(result.stressPreview));
    if (result.issues.length > 0) failed += 1;
    for (const { code, message } of result.issues)
      console.log(`FAIL ${item.dir}: [${code}] ${message}`);
  }
  console.log(`${String(items.length)} library template(s) checked, ${String(failed)} failed.`);
} finally {
  await browser.close();
  await server.close();
}
process.exitCode = failed > 0 ? 1 : 0;

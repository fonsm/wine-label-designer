// The label studio's shop mode (docs/specs/design-studio.md, "Shop mode"; AGENTS.md, "Template
// ideas"): Claude Code takes the shop's template requests, checks its ideas and sends them back
// for the shop owner's review in the admin page. Only the shop owner approves.
//   npm run studio:shop new     say whether there is new work since the last pull (changes nothing)
//   npm run studio:shop pull    take the open requests ("working"), write design-studio/shop/inbox.json
//   npm run studio:shop check   check and draw each local idea not yet sent, at its request's label size
//   npm run studio:shop push    send the ideas that passed; finish their requests ("done", with a note)
// The shop and the app's credentials come from ~/.config/wine-label-studio/shop.env (or the file
// STUDIO_SHOP_ENV names), outside the repository; the access token lives only in memory. Neither
// is ever printed. Setup: design-studio/SHOP-SETUP.md. "check" uses Playwright's Chromium
// (PW_CHANNEL=chrome: Google Chrome, as for npm run studio:render).
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import {
  localIdeaFolders,
  readShopEnv,
  requestToken,
  shopFetch,
  shopSettings,
} from './studio-shop-lib.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const command = process.argv[2];
if (!['new', 'pull', 'check', 'push'].includes(command ?? '')) {
  console.error('Usage: npm run studio:shop new | pull | check | push');
  process.exit(2);
}

const server = await createServer({
  root,
  server: { port: 0, host: '127.0.0.1' },
  logLevel: 'error',
});
try {
  const load = (path) => server.ssrLoadModule(path);
  const inbox = await load('/src/studio/shopInbox.ts');
  const ideas = await load('/src/admin/templateIdeas.ts');
  const api = await load('/src/admin/api.ts');
  const { templateChecksum } = await load('/src/templates/thumbnails.ts');
  const inboxPath = join(root, inbox.INBOX_FILE);

  /** A fetch for the admin page's calls, sent to the shop with a fresh 24-hour token. */
  async function connect() {
    const file =
      process.env.STUDIO_SHOP_ENV ?? join(homedir(), '.config/wine-label-studio/shop.env');
    const { values, warning } = readShopEnv(file, process.env);
    if (warning) console.warn(`Warning: ${warning}`);
    const settings = shopSettings(values);
    const token = await requestToken(settings);
    console.log(`Connected to ${settings.store}.`);
    return shopFetch(settings, token);
  }

  /** Everything the inbox is made of, read from the shop. */
  async function readShop(fetchFn) {
    if (!(await ideas.templateIdeasReady(fetchFn))) {
      throw new Error(
        'The shop has no "Template request" and "Template idea" definitions yet: the admin page\'s "Template ideas" says how to set them up.',
      );
    }
    const [requests, found, bottles, templates, sales] = await Promise.all([
      ideas.listTemplateRequests(fetchFn),
      ideas.listTemplateIdeas(fetchFn),
      api.listBottles(fetchFn),
      api.listAllTemplates(fetchFn),
      api.listTemplateSales(fetchFn),
    ]);
    return inbox.buildInbox({
      pulledAt: new Date().toISOString(),
      requests: requests.requests,
      ideas: found.ideas,
      broken: [...requests.broken, ...found.broken],
      bottles,
      templates,
      sales,
    });
  }

  function writeInbox(data) {
    mkdirSync(join(root, inbox.SHOP_DIR), { recursive: true });
    writeFileSync(inboxPath, `${JSON.stringify(data, null, 2)}\n`);
  }

  function readInbox() {
    if (!existsSync(inboxPath)) throw new Error('No inbox yet: run "npm run studio:shop pull".');
    return JSON.parse(readFileSync(inboxPath, 'utf8'));
  }

  /** The local ideas not yet sent, read and checksummed; and the folders that cannot be read. */
  async function localIdeas() {
    const read = [];
    const refused = [];
    for (const folder of localIdeaFolders(root).filter((each) => !each.pushed)) {
      const checksum = await templateChecksum(folder.design);
      const result = inbox.readLocalIdea(folder, checksum);
      if (result.ok) read.push({ idea: result.idea, checksum });
      else refused.push({ dir: result.dir, reason: result.reason, checksum });
    }
    return { read, refused };
  }

  /** The revisions already there at the last pull (none without an inbox). */
  const takenRevisions = () => (existsSync(inboxPath) ? (readInbox().takenRevisions ?? []) : []);

  // For the Mac's check every few minutes: the last line starts with "New work" or "No new work".
  if (command === 'new') {
    const data = await readShop(await connect());
    const { requests, revisions } = inbox.newWork(data, takenRevisions());
    console.log(
      requests.length + revisions.length > 0
        ? `New work: ${String(requests.length)} request(s), ${String(revisions.length)} revision(s).`
        : 'No new work.',
    );
  }

  if (command === 'pull') {
    const fetchFn = await connect();
    const data = await readShop(fetchFn);
    data.takenRevisions = data.revisions;
    let taken = 0;
    for (const request of data.requests.filter((each) => each.status === 'open')) {
      await ideas.setRequestStatus(
        request.id,
        'working',
        'Claude Code is making the ideas.',
        fetchFn,
      );
      request.status = 'working';
      taken += 1;
    }
    writeInbox(data);
    console.log(`Took ${String(taken)} new request(s). Inbox: ${inbox.INBOX_FILE}\n`);
    console.log(inbox.inboxSummary(data));
  }

  if (command === 'check') {
    const data = readInbox();
    const { read, refused } = await localIdeas();
    const items = [];
    for (const { idea, checksum } of read) {
      const request = data.requests.find((each) => each.handle === idea.requestHandle);
      const labelSize = request ? inbox.expectedSize(idea.design, request) : null;
      if (!request) {
        refused.push({
          dir: idea.dir,
          checksum,
          reason: `its request "${idea.requestHandle}" is not open (run "npm run studio:shop pull")`,
        });
      } else if (!labelSize) {
        refused.push({
          dir: idea.dir,
          checksum,
          reason: 'no bottle of its request has a label size',
        });
      } else {
        items.push({
          dir: idea.dir,
          details: ideas.ideaDetailsOf(idea.candidate),
          design: idea.design,
          labelSize,
          photoFilter: idea.candidate.photoFilter,
          related: inbox.relatedIds(
            data,
            read.map((each) => each.idea),
            idea,
          ),
          checksum,
        });
      }
    }
    const others = inbox.ideaOthers(
      data,
      read.map((each) => each.idea),
    );
    const report = (dir, checksum, labelSize, issues) =>
      writeFileSync(
        join(root, dir, 'report.json'),
        `${JSON.stringify({ checksum, labelSize, passed: issues.length === 0, issues }, null, 2)}\n`,
      );
    let failed = 0;
    for (const { dir, checksum, reason } of refused) {
      report(dir, checksum, null, [{ code: 'files', message: reason }]);
      console.log(`FAIL ${dir}\n  - ${reason}`);
      failed += 1;
    }
    if (items.length > 0) {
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
        // Only the local dev server: an idea is drawn with the app's own fonts and graphics.
        await page.route(/^(?!http:\/\/127\.0\.0\.1:)/, (route) => route.abort());
        await page.goto(`http://127.0.0.1:${String(address.port)}/src/studio/shop-check.html`);
        await page.waitForFunction(() => 'checkShopIdeas' in globalThis);
        const results = await page.evaluate(
          ([list, designs]) => globalThis.checkShopIdeas(list, designs),
          [
            items.map(({ dir, details, design, labelSize, photoFilter, related }) => ({
              dir,
              details,
              design,
              labelSize,
              photoFilter,
              related,
            })),
            others,
          ],
        );
        for (const { dir, preview, stressPreview, photoPreview, issues } of results) {
          const item = items.find((each) => each.dir === dir);
          const png = (dataUrl) => Buffer.from(dataUrl.split(',')[1], 'base64');
          writeFileSync(join(root, dir, 'preview.png'), png(preview));
          writeFileSync(join(root, dir, 'preview-stress.png'), png(stressPreview));
          if (photoPreview) writeFileSync(join(root, dir, 'preview-photo.png'), png(photoPreview));
          report(dir, item.checksum, item.labelSize, issues);
          console.log(`${issues.length === 0 ? 'PASS' : 'FAIL'} ${dir}`);
          for (const issue of issues) console.log(`  - [${issue.code}] ${issue.message}`);
          if (issues.length > 0) failed += 1;
        }
      } finally {
        await browser.close();
      }
    }
    console.log(
      `${String(items.length + refused.length)} idea version(s) checked, ${String(failed)} failed.`,
    );
    process.exitCode = failed > 0 ? 1 : 0;
  }

  if (command === 'push') {
    const fetchFn = await connect();
    // The shop as it is now: the shop owner may have decided or changed something meanwhile.
    const data = await readShop(fetchFn);
    // A revision asked for during this run is still new.
    data.takenRevisions = takenRevisions();
    writeInbox(data);
    const { read, refused } = await localIdeas();
    const plan = inbox.pushPlan(
      read.map((each) => each.idea),
      data,
    );
    const sent = [];
    for (const each of plan.push) {
      const entryId = await ideas.createTemplateIdea(
        { requestId: each.requestId, details: each.details, design: each.design },
        fetchFn,
      );
      writeFileSync(
        join(root, each.dir, 'pushed.json'),
        `${JSON.stringify({ entryId, pushedAt: new Date().toISOString() }, null, 2)}\n`,
      );
      sent.push(each);
      console.log(`SENT ${each.dir}`);
    }
    for (const { id, note } of inbox.finishedRequests(data, sent)) {
      await ideas.setRequestStatus(id, 'done', note, fetchFn);
      const request = data.requests.find((each) => each.id === id);
      console.log(`DONE ${request?.handle ?? id}: ${note}`);
    }
    const notSent = [...refused, ...plan.refused];
    for (const { dir, reason } of notSent) console.log(`NOT SENT ${dir}\n  - ${reason}`);
    console.log(
      `${String(sent.length)} idea(s) sent for the shop owner's review, ${String(notSent.length)} not sent.`,
    );
    process.exitCode = notSent.length > 0 ? 1 : 0;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await server.close();
}

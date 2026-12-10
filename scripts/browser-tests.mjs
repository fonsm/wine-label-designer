// CI (.github/workflows/ci.yml): do a pull request's changes need the browser tests (Playwright)?
// Not when it changes only documentation (the owner's decision of 2026-12-10): the Markdown files
// at the top of the repository and everything under docs/. No browser test reads them; the fast
// job (lint with Prettier, unit tests, build) still runs for every pull request.
// Usage: git diff --name-only BASE...HEAD | node scripts/browser-tests.mjs  → prints code=true|false
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Documentation only: a top-level Markdown file, or anything under docs/. */
function isDocumentation(file) {
  return /^[^/]+\.md$/i.test(file) || file.startsWith('docs/');
}

/**
 * True unless every changed file is documentation. An empty list (nothing known) runs them, to be
 * safe.
 */
export function needsBrowserTests(files) {
  const changed = files.map((file) => file.trim()).filter((file) => file !== '');
  return changed.length === 0 || !changed.every(isDocumentation);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = readFileSync(0, 'utf8').split('\n');
  process.stdout.write(`code=${String(needsBrowserTests(files))}\n`);
}

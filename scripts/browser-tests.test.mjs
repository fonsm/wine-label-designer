import { describe, expect, it } from 'vitest';
import { needsBrowserTests } from './browser-tests.mjs';

describe('needsBrowserTests (CI: the Playwright parts run unless a pull request changes only docs)', () => {
  it('skips them when only documentation changed', () => {
    expect(needsBrowserTests(['README.md', 'docs/shopify/save-designs-count.liquid'])).toBe(false);
    expect(
      needsBrowserTests(['AGENTS.md', 'PRIVACY-NOTES.md', 'docs/history/SHOPIFY-TEST.md']),
    ).toBe(false);
  });

  it('runs them as soon as one file is not documentation', () => {
    expect(needsBrowserTests(['README.md', 'src/admin/ranking.ts'])).toBe(true);
    expect(needsBrowserTests(['e2e/admin.spec.ts'])).toBe(true);
    expect(needsBrowserTests(['.github/workflows/ci.yml'])).toBe(true);
    expect(needsBrowserTests(['package-lock.json'])).toBe(true);
  });

  it('counts the top-level Markdown files as docs, also LICENSES.md (its unit test still runs)', () => {
    expect(needsBrowserTests(['LICENSES.md', 'MANUAL-TEST.md'])).toBe(false);
  });

  it('runs them for Markdown inside the code folders, which code may import', () => {
    expect(needsBrowserTests(['src/templates/data/README.md'])).toBe(true);
    expect(needsBrowserTests(['e2e/README.md'])).toBe(true);
  });

  it('runs them when the list of changed files is empty or unknown, to be safe', () => {
    expect(needsBrowserTests([])).toBe(true);
    expect(needsBrowserTests(['', '  '])).toBe(true);
  });
});

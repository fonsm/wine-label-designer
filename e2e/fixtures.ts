// The Playwright `test` used by all specs. It fails any test whose page logs a console error or
// throws an uncaught exception, so errors anywhere in the app are noticed. And it keeps the 3D
// preview on slow test machines (src/preview/testSwitch.ts).
import { test as base, expect } from '@playwright/test';
import { KEEP_3D_FOR_TESTS } from '../src/preview/testSwitch';

export const test = base.extend<{
  /** Console errors a test causes on purpose (rarely needed; give the reason where it is set). */
  expectedConsoleErrors: RegExp[];
  noConsoleErrors: undefined;
  keep3d: undefined;
}>({
  // GitHub's 2-core machines sometimes miss the 3D frame-time check and the preview falls back to
  // its flat picture; tests of what the 3D bottle shows would then fail by chance.
  keep3d: [
    async ({ page }, use) => {
      await page.addInitScript((flag) => {
        (window as unknown as Record<string, unknown>)[flag] = true;
      }, KEEP_3D_FOR_TESTS);
      await use(undefined);
    },
    { auto: true },
  ],
  expectedConsoleErrors: [[], { option: true }],
  noConsoleErrors: [
    async ({ page, expectedConsoleErrors }, use) => {
      const errors: string[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(`console.error: ${message.text()}`);
      });
      page.on('pageerror', (error) => errors.push(`uncaught: ${error.message}`));
      await use(undefined);
      const unexpected = errors.filter(
        (error) => !expectedConsoleErrors.some((pattern) => pattern.test(error)),
      );
      expect(unexpected, 'errors in the browser console').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
export type { Locator, Page, TestInfo } from '@playwright/test';

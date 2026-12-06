import { defineConfig, devices } from '@playwright/test';
import { ON_CI } from './e2e/machine';

const PORT = 4173;

/** On GitHub's smaller machine (e2e/machine.ts) the tests wait longer; every check stays the same. */
const SMALL_MACHINE = ON_CI;

// E2E tests run against the production build served as static files,
// so they also prove the build works without any backend.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: true,
  retries: 0,
  timeout: SMALL_MACHINE ? 90_000 : 30_000,
  expect: { timeout: SMALL_MACHINE ? 15_000 : 5_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${String(PORT)}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npx vite preview --port ${String(PORT)} --strictPort`,
    url: `http://localhost:${String(PORT)}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

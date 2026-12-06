// Where the browser tests run. GitHub runs private repositories on smaller machines (2 cores and
// 7 GB instead of 4 cores and 16 GB; this one is private since 2026-12-06), so there the tests
// wait longer and the 3D speed limit is wider (the owner's decision of 2026-12-06).

/** Node's environment, read without Node's types (the project has none). */
const env =
  (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

/** GitHub Actions (it sets CI=true). */
export const ON_CI = env.CI === 'true';

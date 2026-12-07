// The browser tests' switch (set in e2e/fixtures.ts, decided by the project owner on 2026-12-07):
// keep the 3D preview even when the frame-time check finds this machine too slow (its lower
// resolution step still applies, only the flat fallback is skipped). GitHub's
// 2-core test machines draw 3D in software and sometimes miss the limit, and the preview then
// shows its flat fallback, so tests of what the 3D bottle shows fail by chance. The check itself
// is tested on its own (performance.test.ts). The app never sets this switch.

/** The global property the tests set to true before the page loads. */
export const KEEP_3D_FOR_TESTS = '__wineLabelDesignerKeep3dForTests';

/** Whether the browser tests asked to keep the 3D preview (`scope`: the page's global object). */
export function keeps3dForTests(scope: object = globalThis): boolean {
  return (scope as Record<string, unknown>)[KEEP_3D_FOR_TESTS] === true;
}

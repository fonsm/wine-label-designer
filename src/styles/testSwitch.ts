// The browser tests' switch for the photo styles (set in e2e/styles.spec.ts): let the styles run
// on the CPU. The test browser has no graphics card (no WebGPU), and the owner's decision of
// 2026-12-17 offers styles only with WebGPU, so without this switch the tests could not run a
// style. Only the place where a style runs changes; the files, their checks and the result are
// the same. The app never sets this switch.

/** The global property the tests set to true before the page loads. */
export const STYLES_ON_CPU_FOR_TESTS = '__wineLabelDesignerStylesOnCpuForTests';

/** Whether the browser tests asked to run the styles on the CPU (`scope`: the global object). */
export function stylesOnCpuForTests(scope: object = globalThis): boolean {
  return (scope as Record<string, unknown>)[STYLES_ON_CPU_FOR_TESTS] === true;
}

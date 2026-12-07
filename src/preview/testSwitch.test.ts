// The browser tests' switch that keeps the 3D preview on slow test machines.
import { describe, expect, it } from 'vitest';
import { KEEP_3D_FOR_TESTS, keeps3dForTests } from './testSwitch';

describe('keeps3dForTests', () => {
  it('is off unless the browser tests set their switch', () => {
    expect(keeps3dForTests({})).toBe(false);
    expect(keeps3dForTests({ [KEEP_3D_FOR_TESTS]: 'yes' })).toBe(false);
    expect(keeps3dForTests({ [KEEP_3D_FOR_TESTS]: true })).toBe(true);
  });

  it('is off in the app itself (nothing sets it)', () => {
    expect(keeps3dForTests()).toBe(false);
  });
});

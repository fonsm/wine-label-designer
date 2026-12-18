import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../collar/defaults';
import {
  FIRST_SHADOW,
  firstExtrude,
  firstOutline,
  shadowOffsetMm,
  withShadowOffset,
} from './textEffectDefaults';

describe('the effects a text starts with when they are switched on', () => {
  it('an outline that stands out from the letters: white around dark ones, dark around light', () => {
    expect(firstOutline('#1a1a1a')).toEqual({ color: '#ffffff', widthMm: 0.4 });
    expect(firstOutline('#fdf6e3ff').color).toBe('#1a1a1a');
  });

  it('a soft shadow down to the right', () => {
    expect(FIRST_SHADOW).toEqual({
      color: '#00000059',
      offsetXMm: 0.5,
      offsetYMm: 0.5,
      blurMm: 0.5,
    });
  });

  it('a 3D block down to the right, in a shade of the letters that sets them apart', () => {
    for (const color of ['#c0392b', '#1a1a1a', '#f5e6c8', '#2e86de']) {
      const block = firstExtrude(color);
      expect(block.depthMm).toBe(1);
      expect(block.angleDeg).toBe(45);
      expect(block.color).toMatch(/^#[0-9a-f]{6}$/);
      expect(contrastRatio(block.color, color)).toBeGreaterThan(1.5);
    }
  });
});

describe('the shadow offset in the toolbar: one number', () => {
  it('is the longer of its two offsets', () => {
    expect(shadowOffsetMm(FIRST_SHADOW)).toBe(0.5);
    expect(shadowOffsetMm({ ...FIRST_SHADOW, offsetXMm: -2, offsetYMm: 1 })).toBe(2);
  });

  it('a new offset keeps the direction', () => {
    expect(withShadowOffset(FIRST_SHADOW, 1)).toEqual({
      ...FIRST_SHADOW,
      offsetXMm: 1,
      offsetYMm: 1,
    });
    expect(withShadowOffset({ ...FIRST_SHADOW, offsetXMm: -2, offsetYMm: 1 }, 4)).toEqual({
      ...FIRST_SHADOW,
      offsetXMm: -4,
      offsetYMm: 2,
    });
  });

  it('from no offset: down to the right; 0 is right under the letters', () => {
    const none = { ...FIRST_SHADOW, offsetXMm: 0, offsetYMm: 0 };
    expect(withShadowOffset(none, 1)).toMatchObject({ offsetXMm: 1, offsetYMm: 1 });
    expect(withShadowOffset(FIRST_SHADOW, 0)).toMatchObject({ offsetXMm: 0, offsetYMm: 0 });
  });
});

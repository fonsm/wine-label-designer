import { describe, expect, it } from 'vitest';
import { bottleShape } from '../templates/catalog';
import { arcAtScreenX, imageXAtScreenX } from './flat';
import { labelWrap } from './wrap';

describe('arcAtScreenX', () => {
  const radius = 38;

  it('is the arc length from the front for a screen offset from the bottle axis', () => {
    expect(arcAtScreenX(0, radius)).toBe(0);
    // Seen from the front, the side of the cylinder (90°) is at x = radius.
    expect(arcAtScreenX(radius, radius)).toBeCloseTo((Math.PI / 2) * radius, 9);
    expect(arcAtScreenX(-radius / 2, radius)).toBeCloseTo(-Math.asin(0.5) * radius, 9);
  });

  it('is squeezed towards the sides, like a real curved label', () => {
    const arc = (x: number) => arcAtScreenX(x, radius) ?? Number.NaN;
    const near = arc(10) - arc(0);
    const far = arc(radius) - arc(radius - 10);
    expect(far).toBeGreaterThan(near);
  });

  it('is null outside the bottle', () => {
    expect(arcAtScreenX(radius + 0.01, radius)).toBeNull();
  });
});

describe('imageXAtScreenX: which part of the label picture is seen at a place on the bottle', () => {
  const bottle = bottleShape('schlegel-750');

  it("shows a label's middle at the front, as before", () => {
    const size = { widthMm: 90, heightMm: 100 };
    const wrap = labelWrap(size, bottle);
    expect(imageXAtScreenX(0, wrap)).toBeCloseTo(0.5, 9);
  });

  it("shows a full cover's design area in its middle at the front, the panel behind", () => {
    const size = { widthMm: 247, heightMm: 110, panelWidthMm: 127 };
    const wrap = labelWrap(size, bottle);
    const middle = (size.panelWidthMm + size.widthMm) / 2 / size.widthMm;
    expect(imageXAtScreenX(0, wrap)).toBeCloseTo(middle, 9);
    // Seen from the front, the panel (left of 127 mm) never shows.
    const left = imageXAtScreenX(-wrap.radiusMm, wrap) ?? 0;
    expect(left * size.widthMm).toBeGreaterThan(size.panelWidthMm - 1);
  });
});

// The collar's seal on the 3D bottle: a patch on the bottle's surface around the band's middle.
import { describe, expect, it } from 'vitest';
import { collarBand } from '../collar/geometry';
import { radiusAt, type BottleShape } from '../templates/bottles';
import { bottleShape } from '../templates/catalog';
import { pointBelow, sealGeometry } from './seal';
import { referenceBordeaux } from '../templates/testing/referenceBottle';

/** A bottle that is a straight cylinder of radius 15 from y 0 to 100, then a cone to r 10 at 120. */
const simple = {
  ...referenceBordeaux(),
  profile: [
    { r: 0, y: 0 },
    { r: 15, y: 0 },
    { r: 15, y: 100 },
    { r: 10, y: 120 },
    { r: 0, y: 120 },
  ],
} satisfies BottleShape;

describe('pointBelow (down the bottle’s surface along its profile)', () => {
  it('on a straight part: straight down', () => {
    expect(pointBelow(simple, 90, 30)).toEqual({ r: 15, y: 60 });
  });

  it('over a slope: measured along it', () => {
    // From the cone's top (r 10, y 120) down its slanted side (length sqrt(25 + 400)).
    const slant = Math.hypot(5, 20);
    const point = pointBelow(simple, 120, slant + 10);
    expect(point.r).toBeCloseTo(15, 9);
    expect(point.y).toBeCloseTo(90, 9);
    const half = pointBelow(simple, 120, slant / 2);
    expect(half.r).toBeCloseTo(12.5, 9);
    expect(half.y).toBeCloseTo(110, 9);
  });

  it('starts where it is asked to', () => {
    expect(pointBelow(simple, 110, 0)).toEqual({ r: 12.5, y: 110 });
  });
});

describe('pointBelow, upwards (a negative distance)', () => {
  it('climbs the profile', () => {
    expect(pointBelow(simple, 90, -10)).toEqual({ r: 15, y: 100 });
    const slant = Math.hypot(5, 20);
    const point = pointBelow(simple, 100, -slant / 2);
    expect(point.r).toBeCloseTo(12.5, 9);
    expect(point.y).toBeCloseTo(110, 9);
  });
});

describe('sealGeometry', () => {
  // A straight neck (the reference Bordeaux, test data) and a cone (Champagne).
  for (const [id, shape] of [
    ['reference-bordeaux', () => referenceBordeaux()],
    ['champagne-750', () => bottleShape('champagne-750')],
  ] as const) {
    it(`${id}: the seal on the front, centred on the band's middle, just off the bottle`, () => {
      const bottle = shape();
      const band = collarBand(bottle);
      if (!band) throw new Error('no collar');
      const middle = (band.topMm + band.bottomMm) / 2;
      const geometry = sealGeometry(bottle, 20, 1, 8);
      const position = geometry.getAttribute('position');
      const uv = geometry.getAttribute('uv');
      // 9 × 9 points, top row first.
      expect(position.count).toBe(81);
      // The middle point (row 4 of 9, column 4): at the band's middle, in front (z), 1 mm off
      // the glass.
      expect(position.getX(40)).toBeCloseTo(0, 6);
      expect(position.getY(40)).toBeCloseTo(middle, 3);
      expect(position.getZ(40)).toBeCloseTo(radiusAt(bottle, middle) + 1, 3);
      // The top row lies above the band's middle, the bottom row below (along the surface,
      // 10 mm each way, so at most 10 mm in height); left is -x, right +x (as seen from the front).
      expect(position.getY(4)).toBeGreaterThan(middle + 5);
      expect(position.getY(4)).toBeLessThanOrEqual(middle + 10 + 1e-3);
      expect(position.getY(76)).toBeLessThan(middle - 5);
      expect(position.getX(72)).toBeLessThan(0);
      expect(position.getX(80)).toBeGreaterThan(0);
      // The picture: its top-left corner at the patch's top left.
      expect([uv.getX(0), uv.getY(0)]).toEqual([0, 1]);
      expect([uv.getX(80), uv.getY(80)]).toEqual([1, 0]);
      // Every point is 1 mm off the bottle's surface.
      for (let i = 0; i < position.count; i++) {
        const distance = Math.hypot(position.getX(i), position.getZ(i));
        expect(distance).toBeCloseTo(radiusAt(bottle, position.getY(i)) + 1, 3);
      }
    });
  }
});

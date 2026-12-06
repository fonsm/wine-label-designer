// The collar's seal (the owner's decisions of 2026-12-06): a round medallion, twice the collar's
// height across, its top at the band's middle, cut out with the band as one piece.
import { describe, expect, it } from 'vitest';
import { bottleShape } from '../templates/catalog';
import { arcApex, collarBand, collarPattern, patternOutline, type Point } from './geometry';
import { createEmptyDesign, type Design } from '../model/schema';
import { outlineWithSeal, sealCentre, sealDiameterMm, sealPhotoUrl, unionWithCircle } from './seal';

const bounds = (points: Point[]) => ({
  minX: Math.min(...points.map((p) => p.x)),
  maxX: Math.max(...points.map((p) => p.x)),
  minY: Math.min(...points.map((p) => p.y)),
  maxY: Math.max(...points.map((p) => p.y)),
});

describe('sealDiameterMm', () => {
  it("is twice the collar's height, fixed per bottle", () => {
    expect(sealDiameterMm(bottleShape('bordeaux-750'))).toBe(20);
    expect(sealDiameterMm(bottleShape('sparkling-750'))).toBe(36);
    expect(sealDiameterMm(bottleShape('champagne-750'))).toBe(44);
    expect(sealDiameterMm({ ...bottleShape('sparkling-750'), collar: { heightMm: 25 } })).toBe(50);
  });

  it('is 0 on a bottle without a collar', () => {
    expect(sealDiameterMm({ ...bottleShape('bordeaux-750'), collar: null })).toBe(0);
  });
});

describe('sealCentre (in the pattern’s coordinates)', () => {
  it("on a strip: below the front's middle, its top at the band's middle", () => {
    const pattern = { kind: 'strip', widthMm: 100, heightMm: 20 } as const;
    expect(sealCentre(pattern, 36)).toEqual({ x: 50, y: 10 + 18 });
  });

  it("on a ring segment: straight down from the cone's tip, its top at the band's middle radius", () => {
    const band = collarBand(bottleShape('champagne-750'));
    if (!band) throw new Error('no collar');
    const pattern = collarPattern(band);
    if (pattern.kind !== 'arc') throw new Error('expected a cone');
    const apex = arcApex(pattern);
    const middle = (pattern.outerRadiusMm + pattern.innerRadiusMm) / 2;
    const centre = sealCentre(pattern, 44);
    expect(centre.x).toBeCloseTo(apex.x, 6);
    expect(centre.y).toBeCloseTo(apex.y + middle + 22, 6);
  });
});

describe('unionWithCircle', () => {
  const square = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];

  it('replaces the edge inside the circle by the circle, around the outside', () => {
    const union = unionWithCircle(square, { x: 5, y: 12 }, 4, 32);
    const box = bounds(union);
    expect(box).toEqual({ minX: 0, maxX: 10, minY: 0, maxY: 16 });
    // The corners stay; nothing of the circle is inside the square.
    for (const corner of square) expect(union).toContainEqual(corner);
    expect(union.every((p) => p.y <= 10 || Math.hypot(p.x - 5, p.y - 12) <= 4 + 1e-9)).toBe(true);
    // Where the circle crosses the bottom edge: x = 5 ± sqrt(16 - 4).
    expect(union.some((p) => Math.abs(p.x - (5 + Math.sqrt(12))) < 1e-9 && p.y === 10)).toBe(true);
    expect(union.some((p) => Math.abs(p.x - (5 - Math.sqrt(12))) < 1e-9 && p.y === 10)).toBe(true);
  });

  it('leaves the outline as it is when the circle does not reach it', () => {
    expect(unionWithCircle(square, { x: 5, y: 30 }, 4, 32)).toEqual(square);
  });
});

describe('outlineWithSeal', () => {
  for (const id of ['sparkling-750', 'champagne-750', 'bordeaux-750']) {
    it(`${id}: the band's outline plus the seal hanging below its middle, also grown by the bleed`, () => {
      const bottle = bottleShape(id);
      const band = collarBand(bottle);
      if (!band) throw new Error('no collar');
      const pattern = collarPattern(band);
      const diameter = sealDiameterMm(bottle);
      const centre = sealCentre(pattern, diameter);
      for (const grow of [0, 3]) {
        const plain = bounds(patternOutline(pattern, grow));
        const withSeal = bounds(outlineWithSeal(pattern, grow, diameter));
        expect(withSeal.minX).toBeCloseTo(plain.minX, 6);
        expect(withSeal.maxX).toBeCloseTo(plain.maxX, 6);
        expect(withSeal.minY).toBeCloseTo(plain.minY, 6);
        // The seal's lowest point, grown by the bleed.
        expect(withSeal.maxY).toBeCloseTo(centre.y + diameter / 2 + grow, 1);
      }
    });
  }
});

describe('sealPhotoUrl', () => {
  const photo = 'data:image/png;base64,AAAA';
  const design = (photoSpot: boolean, sealPhoto?: string): Design => ({
    ...createEmptyDesign(),
    assets: { me: { dataUrl: photo } },
    collar: {
      enabled: true,
      text: '',
      background: '#ffffff',
      template: {
        id: 'gold',
        seal: { diameterMm: 36, photo: photoSpot, elements: [] },
        widthMm: 40,
        heightMm: 15,
        elements: [],
      },
      ...(sealPhoto ? { sealPhoto } : {}),
    },
  });

  it("is the shopper's photo, in a seal with a photo spot", () => {
    expect(sealPhotoUrl(design(true, 'me'))).toBe(photo);
  });

  it('is null without a photo, or without a photo spot', () => {
    expect(sealPhotoUrl(design(true))).toBeNull();
    expect(sealPhotoUrl(design(false, 'me'))).toBeNull();
  });
});

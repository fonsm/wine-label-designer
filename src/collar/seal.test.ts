// The collar's seal (the owner's decisions of 2026-12-06): a round medallion, twice the collar's
// height across, the band running through its middle, cut out with the band as one piece.
import { describe, expect, it } from 'vitest';
import { bottleShape } from '../templates/catalog';
import { arcApex, collarBand, collarPattern, patternOutline, type Point } from './geometry';
import { createEmptyDesign, type Design } from '../model/schema';
import {
  outlineWithSeal,
  sealCentre,
  sealDiameterMm,
  sealPhotoDiameterMm,
  sealPhotoUrl,
  unionWithCircle,
} from './seal';
import { referenceBordeaux } from '../templates/testing/referenceBottle';

const bounds = (points: Point[]) => ({
  minX: Math.min(...points.map((p) => p.x)),
  maxX: Math.max(...points.map((p) => p.x)),
  minY: Math.min(...points.map((p) => p.y)),
  maxY: Math.max(...points.map((p) => p.y)),
});

describe('sealDiameterMm', () => {
  it("is twice the collar's height, fixed per bottle", () => {
    expect(sealDiameterMm(referenceBordeaux())).toBe(20);
    expect(sealDiameterMm(bottleShape('schlegel-750'))).toBe(36);
    expect(sealDiameterMm(bottleShape('champagne-750'))).toBe(44);
    expect(sealDiameterMm({ ...bottleShape('schlegel-750'), collar: { heightMm: 25 } })).toBe(50);
  });

  it('is 0 on a bottle without a collar', () => {
    expect(sealDiameterMm({ ...referenceBordeaux(), collar: null })).toBe(0);
  });
});

describe("sealPhotoDiameterMm (the shopper's photo inside its frame)", () => {
  it('is the seal less a 2 mm frame all round, on every bottle (the owner, 2026-12-07)', () => {
    // Seals of 24 (Bordeaux), 36 (Schlegel) and 44 mm (Champagne).
    expect(sealPhotoDiameterMm(24)).toBe(20);
    expect(sealPhotoDiameterMm(36)).toBe(32);
    expect(sealPhotoDiameterMm(44)).toBe(40);
  });

  it('is never below nothing', () => {
    expect(sealPhotoDiameterMm(3)).toBe(0);
  });
});

describe('sealCentre (in the pattern’s coordinates)', () => {
  it("on a strip: on the front's middle, on the band's centre line", () => {
    const pattern = { kind: 'strip', widthMm: 100, heightMm: 20 } as const;
    expect(sealCentre(pattern)).toEqual({ x: 50, y: 10 });
  });

  it("on a ring segment: straight down from the cone's tip, on the band's middle radius", () => {
    const band = collarBand(bottleShape('champagne-750'));
    if (!band) throw new Error('no collar');
    const pattern = collarPattern(band);
    if (pattern.kind !== 'arc') throw new Error('expected a cone');
    const apex = arcApex(pattern);
    const middle = (pattern.outerRadiusMm + pattern.innerRadiusMm) / 2;
    const centre = sealCentre(pattern);
    expect(centre.x).toBeCloseTo(apex.x, 6);
    expect(centre.y).toBeCloseTo(apex.y + middle, 6);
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

  it('a circle across both edges (the band through its middle): never through the inside', () => {
    const band = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 10 },
      { x: 0, y: 10 },
    ];
    // Both directions round (a ring segment's outline runs the other way than a strip's).
    for (const outline of [band, [...band].reverse()]) {
      const union = unionWithCircle(outline, { x: 15, y: 5 }, 8, 64);
      // Above and below the band: the circle's top and bottom.
      const box = bounds(union);
      expect(box.minY).toBeCloseTo(-3, 1);
      expect(box.maxY).toBeCloseTo(13, 1);
      // No point strictly inside the band (the cut runs only around the outside).
      const inside = union.filter((p) => p.x > 0 && p.x < 30 && p.y > 1e-9 && p.y < 10 - 1e-9);
      expect(inside).toEqual([]);
    }
  });

  it('leaves the outline as it is when the circle does not reach it', () => {
    expect(unionWithCircle(square, { x: 5, y: 30 }, 4, 32)).toEqual(square);
  });
});

describe('outlineWithSeal', () => {
  // The two cones (Schlegel, Champagne) and a straight neck (the reference Bordeaux, test data).
  for (const [id, shape] of [
    ['schlegel-750', () => bottleShape('schlegel-750')],
    ['champagne-750', () => bottleShape('champagne-750')],
    ['reference-bordeaux', () => referenceBordeaux()],
  ] as const) {
    it(`${id}: the band's outline plus the seal around its middle, also grown by the bleed`, () => {
      const bottle = shape();
      const band = collarBand(bottle);
      if (!band) throw new Error('no collar');
      const pattern = collarPattern(band);
      const diameter = sealDiameterMm(bottle);
      const centre = sealCentre(pattern);
      for (const grow of [0, 3]) {
        const plain = bounds(patternOutline(pattern, grow));
        const withSeal = bounds(outlineWithSeal(pattern, grow, diameter));
        expect(withSeal.minX).toBeCloseTo(plain.minX, 6);
        expect(withSeal.maxX).toBeCloseTo(plain.maxX, 6);
        // Twice the band's height across: it reaches above and below the band. (On a cone the
        // band's ends hang higher than its middle, so the shape is not taller at the top there.)
        const outline = outlineWithSeal(pattern, grow, diameter);
        const top = Math.min(
          ...outline.filter((p) => Math.abs(p.x - centre.x) < 2).map((p) => p.y),
        );
        // The circle has 96 points, so the nearest lies up to about 2 mm from its top.
        expect(top).toBeCloseTo(centre.y - diameter / 2 - grow, 0);
        expect(withSeal.minY).toBeCloseTo(Math.min(plain.minY, top), 6);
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
        seal: { photo: photoSpot },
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

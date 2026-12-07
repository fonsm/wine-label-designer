// The collar sheet (the owner's decisions of 2026-12-07): band and seal as one flat shape, as it
// is printed and cut, in one coordinate system for the designer and for print.
import { describe, expect, it } from 'vitest';
import { bottleShape } from '../templates/catalog';
import { referenceBordeaux } from '../templates/testing/referenceBottle';
import { collarBand, collarPattern, patternOutline, type Point } from './geometry';
import { sealCentre, sealDiameterMm } from './seal';
import { collarSheet } from './sheet';

const bounds = (points: Point[]) => ({
  minX: Math.min(...points.map((p) => p.x)),
  maxX: Math.max(...points.map((p) => p.x)),
  minY: Math.min(...points.map((p) => p.y)),
  maxY: Math.max(...points.map((p) => p.y)),
});

/** Whether a point lies inside a closed polygon (even-odd rule). */
function inside(point: Point, polygon: Point[]): boolean {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i] as Point;
    const b = polygon[j] as Point;
    if (
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    ) {
      result = !result;
    }
  }
  return result;
}

/** The shortest distance from a point to a closed outline. */
function distanceToOutline(point: Point, outline: Point[]): number {
  let best = Infinity;
  outline.forEach((a, index) => {
    const b = outline[(index + 1) % outline.length] as Point;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.max(
      0,
      Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
    );
    best = Math.min(best, Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy)));
  });
  return best;
}

describe('collarSheet', () => {
  it('is null for a bottle without a collar', () => {
    expect(collarSheet({ ...bottleShape('bordeaux-750'), collar: null })).toBeNull();
  });

  // A cone (Champagne), a nearly straight neck (Bordeaux) and a straight one (test data).
  for (const [id, shape] of [
    ['champagne-750', () => bottleShape('champagne-750')],
    ['bordeaux-750', () => bottleShape('bordeaux-750')],
    ['reference-bordeaux', () => referenceBordeaux()],
  ] as const) {
    describe(id, () => {
      const bottle = shape();
      const sheet = collarSheet(bottle);
      if (!sheet) throw new Error('no sheet');
      const band = collarBand(bottle);
      if (!band) throw new Error('no band');
      const pattern = collarPattern(band);
      const diameter = sealDiameterMm(bottle);

      it('its box holds the band and the seal, from 0, 0 (the same with or without a seal)', () => {
        const all = [...sheet.outline(true, 0), ...sheet.outline(false, 0)];
        const box = bounds(all);
        expect(box.minX).toBeGreaterThanOrEqual(-1e-6);
        expect(box.minY).toBeGreaterThanOrEqual(-1e-6);
        expect(box.maxX).toBeLessThanOrEqual(sheet.widthMm + 1e-6);
        expect(box.maxY).toBeLessThanOrEqual(sheet.heightMm + 1e-6);
        // As wide as the band, and the seal's full circle fits.
        const band0 = bounds(patternOutline(pattern, 0));
        expect(sheet.widthMm).toBeCloseTo(band0.maxX - band0.minX, 6);
        expect(sheet.seal.centre.y - diameter / 2).toBeGreaterThanOrEqual(-1e-6);
        expect(sheet.seal.centre.y + diameter / 2).toBeLessThanOrEqual(sheet.heightMm + 1e-6);
      });

      it('places the seal where the print does: its centre is the pattern’s, moved to the sheet', () => {
        const centre = sealCentre(pattern);
        expect(sheet.seal.diameterMm).toBe(diameter);
        expect(sheet.seal.centre.x).toBeCloseTo(centre.x - sheet.origin.x, 6);
        expect(sheet.seal.centre.y).toBeCloseTo(centre.y - sheet.origin.y, 6);
        expect(sheet.pattern).toEqual(pattern);
      });

      it('has a safety margin 1.5 mm inside the cut, with and without the seal', () => {
        for (const withSeal of [true, false]) {
          const cut = sheet.outline(withSeal, 0);
          const safe = sheet.safeOutline(withSeal);
          expect(safe.every((point) => inside(point, cut))).toBe(true);
          // Every point of the margin is about 1.5 mm from the cut, never closer.
          const gaps = safe.map((point) => distanceToOutline(point, cut));
          expect(Math.min(...gaps)).toBeGreaterThan(1.4);
          expect(Math.min(...gaps)).toBeLessThan(1.6);
        }
      });

      it("the front's top middle: where the band's top edge crosses the front", () => {
        const front = sheet.frontTop;
        expect(front.x).toBeCloseTo(sheet.seal.centre.x, 6);
        // Half the band's paper height above the seal's centre (the band's middle line).
        const paper =
          pattern.kind === 'arc' ? pattern.outerRadiusMm - pattern.innerRadiusMm : pattern.heightMm;
        expect(sheet.seal.centre.y - front.y).toBeCloseTo(paper / 2, 6);
      });
    });
  }
});

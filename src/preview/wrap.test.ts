import { describe, expect, it } from 'vitest';
import { LABEL_GAP_MM, labelWrap } from './wrap';
import { bottleShape } from '../templates/catalog';
import { referenceBordeaux } from '../templates/testing/referenceBottle';

const bottle = referenceBordeaux();
const radius = bottle.bodyRadiusMm + LABEL_GAP_MM;
const zoneHeight = bottle.labelZone.topMm - bottle.labelZone.bottomMm;

describe('labelWrap', () => {
  it('wraps the label width as arc length, so the print is not stretched', () => {
    const wrap = labelWrap({ widthMm: 90, heightMm: 120 }, bottle);
    expect(wrap.radiusMm).toBe(radius);
    expect(wrap.thetaLength * wrap.radiusMm).toBeCloseTo(90, 9);
    expect(wrap.heightMm).toBe(120);
  });

  it('centres the label on the front of the bottle (facing +z)', () => {
    const wrap = labelWrap({ widthMm: 90, heightMm: 120 }, bottle);
    expect(wrap.thetaStart).toBeCloseTo(-wrap.thetaLength / 2, 12);
  });

  it('centres the label in the straight part of the body', () => {
    const wrap = labelWrap({ widthMm: 90, heightMm: 120 }, bottle);
    const { bottomMm, topMm } = bottle.labelZone;
    expect(wrap.centerYMm).toBe((bottomMm + topMm) / 2);
    expect(wrap.centerYMm - wrap.heightMm / 2).toBeGreaterThanOrEqual(bottomMm);
  });

  it('shows the whole label image when it fits', () => {
    expect(labelWrap({ widthMm: 90, heightMm: 120 }, bottle).uv).toEqual({
      repeatX: 1,
      repeatY: 1,
      offsetX: 0,
      offsetY: 0,
    });
  });

  it('wraps at most once around, showing the middle of a wider label', () => {
    const circumference = 2 * Math.PI * radius;
    const wrap = labelWrap({ widthMm: 300, heightMm: 100 }, bottle);
    expect(wrap.thetaLength).toBeCloseTo(2 * Math.PI, 12);
    expect(wrap.uv.repeatX).toBeCloseTo(circumference / 300, 12);
    expect(wrap.uv.offsetX).toBeCloseTo((1 - circumference / 300) / 2, 12);
  });

  it('stays on the straight body, showing the middle of a taller label', () => {
    const wrap = labelWrap({ widthMm: 90, heightMm: 300 }, bottle);
    expect(wrap.heightMm).toBe(zoneHeight);
    expect(wrap.uv.repeatY).toBeCloseTo(zoneHeight / 300, 12);
    expect(wrap.uv.offsetY).toBeCloseTo((1 - zoneHeight / 300) / 2, 12);
  });
});

describe('labelWrap: a full cover (the fixed panel left of the design area)', () => {
  // The spec's sizes (docs/specs/full-cover-label.md).
  const covers = [
    ['bordeaux-750', { widthMm: 248, heightMm: 130, panelWidthMm: 128 }],
    ['schlegel-750', { widthMm: 247, heightMm: 110, panelWidthMm: 127 }],
    ['champagne-750', { widthMm: 288, heightMm: 100, panelWidthMm: 148 }],
  ] as const;
  /** The angle where a point of the flat label (mm from its left edge) is on the bottle. */
  const angleAt = (xMm: number, size: { widthMm: number }, wrap: ReturnType<typeof labelWrap>) =>
    wrap.thetaStart + ((xMm / size.widthMm - wrap.uv.offsetX) / wrap.uv.repeatX) * wrap.thetaLength;

  it.each(covers)('goes all the way around on %s, not stretched', (id, size) => {
    const wrap = labelWrap(size, bottleShape(id));
    expect(wrap.thetaLength).toBeCloseTo(2 * Math.PI, 12);
    expect(wrap.uv.repeatX * size.widthMm).toBeCloseTo(wrap.thetaLength * wrap.radiusMm, 9);
    expect(wrap.heightMm).toBe(size.heightMm);
  });

  it.each(covers)('has the middle of the design area at the front on %s', (id, size) => {
    const wrap = labelWrap(size, bottleShape(id));
    const middle = (size.panelWidthMm + size.widthMm) / 2;
    expect(angleAt(middle, size, wrap)).toBeCloseTo(0, 9);
  });

  it.each(covers)('lays the right end over the left one on %s, out of sight', (id, size) => {
    const wrap = labelWrap(size, bottleShape(id));
    // The whole right end shows; only the left end (the empty overlap strip) is covered.
    expect(wrap.uv.offsetX + wrap.uv.repeatX).toBeCloseTo(1, 12);
    expect(wrap.uv.offsetX * size.widthMm).toBeGreaterThan(0);
    expect(wrap.uv.offsetX * size.widthMm).toBeLessThan(14);
    // Seen from the front, the seam is past the bottle's side (90 degrees).
    expect(angleAt(size.widthMm, size, wrap)).toBeGreaterThan(Math.PI / 2);
  });
});

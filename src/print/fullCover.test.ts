import { describe, expect, it } from 'vitest';
import { bottleShape } from '../templates/catalog';
import {
  FULL_COVER_BOX_MARGINS_MM,
  FULL_COVER_MAX_OVERLAP_MM,
  FULL_COVER_MIN_OVERLAP_MM,
  FULL_COVER_MIN_PANEL_MM,
  FULL_COVER_OVERLAP_TOLERANCE_MM,
  MIN_LABEL_SIZE_MM,
  fullCoverGeometry,
  type FullCoverSize,
} from './geometry';

const schlegel = bottleShape('schlegel-750');
const size: FullCoverSize = { widthMm: 247, heightMm: 110, panelWidthMm: 127 };
const circumference = 2 * Math.PI * schlegel.bodyRadiusMm;

const cover = (given: FullCoverSize, bottle = schlegel) => {
  const result = fullCoverGeometry(given, bottle);
  if ('problem' in result) throw new Error(result.problem);
  return result;
};
const problem = (change: Partial<FullCoverSize>) => {
  const result = fullCoverGeometry({ ...size, ...change }, schlegel);
  return 'problem' in result ? result.problem : null;
};

describe('the full cover (docs/specs/full-cover-label.md)', () => {
  it("holds the spec's limits and the legal box's margins", () => {
    expect(FULL_COVER_MIN_OVERLAP_MM).toBe(3);
    expect(FULL_COVER_MAX_OVERLAP_MM).toBe(20);
    expect(FULL_COVER_MIN_PANEL_MM).toBe(100);
    expect(FULL_COVER_BOX_MARGINS_MM).toEqual({ left: 14, right: 22, top: 5, bottom: 5 });
  });

  it.each([
    ['bordeaux-750', { widthMm: 248, heightMm: 130, panelWidthMm: 128 }, 120, 10.5],
    ['schlegel-750', { widthMm: 247, heightMm: 110, panelWidthMm: 127 }, 120, 9.8],
    ['champagne-750', { widthMm: 288, heightMm: 100, panelWidthMm: 148 }, 140, 10.3],
  ])("takes the spec's size on %s", (id, given, designWidthMm, overlapMm) => {
    const result = cover(given, bottleShape(id));
    expect(result).toMatchObject(given);
    expect(result.designArea).toEqual({ widthMm: designWidthMm, heightMm: given.heightMm });
    expect(result.overlapMm).toBeCloseTo(overlapMm, 1);
    // The legal box as in the mock-ups: 14 mm from the left, 22 mm from the panel's right edge.
    expect(result.legalBox).toEqual({
      x: 14,
      y: 5,
      widthMm: given.panelWidthMm - 14 - 22,
      heightMm: given.heightMm - 10,
    });
  });

  it('keeps the legal box clear of the overlap, also a large one', () => {
    const given = { ...size, widthMm: circumference + 19 };
    const { legalBox, overlapMm } = cover(given);
    expect(overlapMm).toBeCloseTo(19, 9);
    expect(legalBox.x).toBeCloseTo(19 + FULL_COVER_OVERLAP_TOLERANCE_MM, 9);
    // Its right edge stays where it was, next to the spine.
    expect(legalBox.x + legalBox.widthMm).toBeCloseTo(size.panelWidthMm - 22, 9);
  });

  it('refuses an overlap outside 3 to 20 mm, naming it', () => {
    expect(problem({ widthMm: circumference + 2.9 })).toContain('overlap');
    expect(problem({ widthMm: circumference + 3.1 })).toBeNull();
    expect(problem({ widthMm: circumference + 19.9 })).toBeNull();
    expect(problem({ widthMm: circumference + 20.1 })).toContain('overlap');
    // Too narrow to go around at all.
    expect(problem({ widthMm: 200, panelWidthMm: 100 })).toContain('overlap');
  });

  it('refuses a label higher than the straight body', () => {
    // 129.2 - 14.5 is not exactly 114.7 in floating point: the full height still fits.
    expect(problem({ heightMm: 114.7 })).toBeNull();
    expect(problem({ heightMm: 114.8 })).toContain('114.7');
  });

  it('refuses a panel too narrow for the legal box', () => {
    expect(problem({ panelWidthMm: FULL_COVER_MIN_PANEL_MM })).toBeNull();
    expect(problem({ panelWidthMm: FULL_COVER_MIN_PANEL_MM - 0.1 })).toContain('panel');
  });

  it('refuses a design area narrower than the smallest label', () => {
    expect(problem({ panelWidthMm: 247 - MIN_LABEL_SIZE_MM })).toBeNull();
    expect(problem({ panelWidthMm: 247 - MIN_LABEL_SIZE_MM + 0.1 })).toContain('design area');
  });

  it('refuses sizes outside 30 to 300 mm and values that are no numbers', () => {
    for (const change of [
      { widthMm: 301 },
      { widthMm: Number.NaN },
      { heightMm: 29 },
      { heightMm: Number.NaN },
      { panelWidthMm: 20 },
      { panelWidthMm: Number.NaN },
    ])
      expect(problem(change), JSON.stringify(change)).toContain('30 to 300 mm');
  });
});

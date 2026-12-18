import { describe, expect, it } from 'vitest';
import { FIGURE_BOX, PHOTO_SPOT_FIGURE, photoSpotLayout } from './photoSpot';

describe("photoSpotLayout: the figure's place in an empty photo spot", () => {
  const sizes: [number, number][] = [
    [300, 360],
    [60, 60],
    [400, 80],
    [40, 300],
  ];

  it.each(sizes)(
    'in a spot of %i × %i the figure keeps its proportions and stays inside',
    (w, h) => {
      for (const withLabel of [true, false]) {
        const { figure, label } = photoSpotLayout(w, h, withLabel);
        expect(figure.width / figure.height).toBeCloseTo(FIGURE_BOX.width / FIGURE_BOX.height);
        expect(figure.x).toBeGreaterThanOrEqual(0);
        expect(figure.y).toBeGreaterThanOrEqual(0);
        expect(figure.x + figure.width).toBeLessThanOrEqual(w);
        expect(figure.y + figure.height).toBeLessThanOrEqual(h);
        // Centred.
        expect(figure.x + figure.width / 2).toBeCloseTo(w / 2);
        if (!withLabel) expect(label).toBeNull();
        if (label) {
          expect(label.y).toBeGreaterThanOrEqual(figure.y + figure.height);
          expect(label.y + label.fontSize).toBeLessThanOrEqual(h);
        }
      }
    },
  );

  it('has room for the text in a usual spot', () => {
    expect(photoSpotLayout(300, 360, true).label).not.toBeNull();
  });
});

describe('PHOTO_SPOT_FIGURE', () => {
  it('two people, and the wine in the two glasses they clink', () => {
    expect(PHOTO_SPOT_FIGURE.eyes).toHaveLength(4);
    expect(PHOTO_SPOT_FIGURE.wine).toHaveLength(2);
    expect(PHOTO_SPOT_FIGURE.lines.length).toBeGreaterThan(10);
  });
});

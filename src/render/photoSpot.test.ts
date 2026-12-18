import { describe, expect, it } from 'vitest';
import { createI18n } from '../i18n';
import {
  CAMERA_BOX,
  CAMERA_LINES,
  FIGURE_BOX,
  PHOTO_SPOT_FIGURE,
  fitPhotoSpot,
  photoSpotLayout,
} from './photoSpot';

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

describe("fitPhotoSpot: the text's lines in the spot's shape", () => {
  /** About as wide as system-ui. */
  const measure = (text: string, fontSize: number) => text.length * fontSize * 0.56;
  const texts = (['en', 'de'] as const).map((language) =>
    createI18n(language).t('editor:photoSpot.placeholder'),
  );
  // Pixels of the templates' spots, with a label about 500 (a desktop) and 330 (a phone) wide.
  const spots = [5.2, 3.4].flatMap((pxPerMm) =>
    (
      [
        ['ellipse', 66, 70],
        ['ellipse', 60, 50],
        ['arch', 40, 50],
        ['rounded', 40, 40],
        ['rect', 96, 59],
        ['rect', 58, 55],
      ] as const
    ).map(([clip, w, h]) => ({ clip, w: w * pxPerMm, h: h * pxPerMm })),
  );

  it.each(texts)('"%s" is whole and inside every usual spot', (text) => {
    for (const { clip, w, h } of spots) {
      const { label, figure } = fitPhotoSpot(clip, w, h, text, measure);
      // Under the camera, which keeps its proportions.
      expect(figure.width / figure.height).toBeCloseTo(CAMERA_BOX.width / CAMERA_BOX.height);
      expect(figure.y).toBeGreaterThanOrEqual(0);
      expect(label, `${clip} ${String(w)} × ${String(h)}`).not.toBeNull();
      if (!label) continue;
      expect(label.lines.join(' ')).toBe(text);
      expect(label.lines.length).toBeLessThanOrEqual(3);
      expect(label.fontSize).toBeGreaterThanOrEqual(9);
      expect(label.y).toBeGreaterThanOrEqual(figure.y + figure.height);
      label.lines.forEach((line, index) => {
        const bottom = label.y + index * label.lineHeight + label.fontSize;
        expect(bottom).toBeLessThanOrEqual(h);
        // An oval is narrower at the text's height.
        const across =
          clip === 'ellipse' ? w * Math.sqrt(Math.max(0, 1 - ((2 * bottom) / h - 1) ** 2)) : w;
        expect(measure(line, label.fontSize)).toBeLessThanOrEqual(across);
      });
    }
  });

  it('sits a little above the middle of a box, where a template may lay its texts over it', () => {
    // "Titelseite": a spot of 96 × 92 mm, with a name box from 62 mm down.
    for (const text of texts) {
      const { label } = fitPhotoSpot('rect', 96 * 5.2, 92 * 5.2, text, measure);
      const bottom = label ? label.y + label.lines.length * label.lineHeight : Infinity;
      expect(bottom).toBeLessThan(62 * 5.2);
    }
  });

  it('splits a long text evenly: no single word left over', () => {
    const { label } = fitPhotoSpot('rect', 160, 260, 'Please upload your photo here', measure);
    expect(label?.lines).toEqual(['Please upload', 'your photo here']);
  });

  it('leaves the text out where there is no room for it: the figure stays', () => {
    const { label, figure } = fitPhotoSpot('rect', 25, 300, 'Upload your photo', measure);
    expect(label).toBeNull();
    expect(figure.width).toBeGreaterThan(0);
  });
});

describe('the camera (the editor)', () => {
  it('lies inside its box, with its line width', () => {
    expect(CAMERA_LINES.length).toBeGreaterThan(3);
    for (const d of CAMERA_LINES) {
      // Absolute commands with x y pairs only.
      const numbers = [...d.matchAll(/-?[\d.]+/g)].map(Number);
      expect(d).toMatch(/^[MLCZ\d\s.-]+$/);
      numbers.forEach((value, index) => {
        const [from, size] =
          index % 2 === 0 ? [CAMERA_BOX.x, CAMERA_BOX.width] : [CAMERA_BOX.y, CAMERA_BOX.height];
        expect(value).toBeGreaterThanOrEqual(from);
        expect(value).toBeLessThanOrEqual(from + size);
      });
    }
  });
});

describe('PHOTO_SPOT_FIGURE (the pictures without text)', () => {
  it('two people, and the wine in the two glasses they clink', () => {
    expect(PHOTO_SPOT_FIGURE.eyes).toHaveLength(4);
    expect(PHOTO_SPOT_FIGURE.wine).toHaveLength(2);
    expect(PHOTO_SPOT_FIGURE.lines.length).toBeGreaterThan(10);
  });
});

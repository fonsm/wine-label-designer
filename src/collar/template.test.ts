// Collar templates (the owner's plan, 2026-12-05): designed on a straight front area of a fixed
// size per bottle, bent onto the collar's printed shape.
import { describe, expect, it } from 'vitest';
import { bottleShape } from '../templates/catalog';
import { COLLAR_FRONT_DEGREES, collarBand, collarPattern, type CollarPattern } from './geometry';
import { COLLAR_SAFE_MARGIN_MM, bendOntoArc, collarFrontArea, type Raster } from './template';

const raster = (width: number, height: number, rgba: [number, number, number, number]) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set(rgba, i);
  return { width, height, data };
};
const pixel = (image: Raster, x: number, y: number) =>
  Array.from(image.data.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 4));

describe('collarFrontArea (where a collar template is designed)', () => {
  it('is the front of the neck: a third of its circumference, the band high, fixed per bottle', () => {
    const bottle = bottleShape('schlegel-750');
    const band = collarBand(bottle);
    if (!band) throw new Error('no collar');
    const area = collarFrontArea(band, collarPattern(band));
    const around = Math.PI * (band.bottomRadiusMm + band.topRadiusMm);
    expect(area.widthMm).toBeCloseTo((around * COLLAR_FRONT_DEGREES) / 360, 2);
    expect(area.heightMm).toBeCloseTo(band.topMm - band.bottomMm, 1);
    expect(area.safeMarginMm).toBe(COLLAR_SAFE_MARGIN_MM);
  });

  it('on a cone (Champagne) is as high as the paper along the cone', () => {
    const band = collarBand(bottleShape('champagne-750'));
    if (!band) throw new Error('no collar');
    const pattern = collarPattern(band);
    if (pattern.kind !== 'arc') throw new Error('expected a cone');
    expect(collarFrontArea(band, pattern).heightMm).toBeCloseTo(
      pattern.outerRadiusMm - pattern.innerRadiusMm,
      3,
    );
  });
});

describe('bendOntoArc (the template on a ring segment, for print)', () => {
  // A ring segment around a tip at (50, -100): inner radius 110, outer 130 (mm), 1 px per mm.
  const pattern: Extract<CollarPattern, { kind: 'arc' }> = {
    kind: 'arc',
    innerRadiusMm: 110,
    outerRadiusMm: 130,
    angle: 0.8,
    widthMm: 100,
    heightMm: 40,
  };
  const apex = { x: 50, y: -100 };
  const frame = { x: 0, y: 0, width: 100, height: 40 };

  it('puts the template centred on the front, upright, between the two edges', () => {
    const target = raster(100, 40, [255, 255, 255, 255]);
    // A 40 × 20 mm template, all red.
    bendOntoArc(target, raster(40, 20, [255, 0, 0, 255]), { pattern, apex, frame, pxPerMm: 1 });
    // The middle of the band, straight below the tip: red.
    expect(pixel(target, 50, 20)).toEqual([255, 0, 0, 255]);
    // Far to the side (outside the front area): still the background.
    expect(pixel(target, 3, 20)).toEqual([255, 255, 255, 255]);
    // Symmetric about the middle.
    expect(pixel(target, 35, 22)).toEqual(pixel(target, 65, 22));
  });

  it('keeps a vertical line of the template radial: its pixels stay on one angle', () => {
    const target = raster(100, 40, [255, 255, 255, 255]);
    const source = raster(40, 20, [0, 0, 0, 0]);
    // A one-pixel vertical line, 10 mm right of the template's middle.
    for (let y = 0; y < 20; y++) source.data.set([0, 0, 255, 255], (y * 40 + 30) * 4);
    bendOntoArc(target, source, { pattern, apex, frame, pxPerMm: 1 });
    const angles: number[] = [];
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 100; x++) {
        if (pixel(target, x, y)[2] === 255 && pixel(target, x, y)[0] === 0) {
          angles.push(Math.atan2(x + 0.5 - apex.x, y + 0.5 - apex.y));
        }
      }
    }
    expect(angles.length).toBeGreaterThan(5);
    const spread = Math.max(...angles) - Math.min(...angles);
    // About one pixel wide at the band's radius: a radial line, not a slanted one.
    expect(spread).toBeLessThan(2 / 110);
    // 10 mm from the middle, measured along the band's middle radius (120 mm).
    const mean = angles.reduce((sum, angle) => sum + angle, 0) / angles.length;
    expect(mean).toBeCloseTo(10.5 / 120, 1);
  });

  it('lets the background show through transparent parts', () => {
    const target = raster(100, 40, [10, 20, 30, 255]);
    bendOntoArc(target, raster(40, 20, [0, 0, 0, 0]), { pattern, apex, frame, pxPerMm: 1 });
    expect(pixel(target, 50, 20)).toEqual([10, 20, 30, 255]);
  });
});

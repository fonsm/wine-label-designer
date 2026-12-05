// Collar templates (the owner's plan, 2026-12-05): the shop owner designs on a straight front
// area of a fixed size per bottle (the part of the neck seen from the front), and the app bends
// it onto the collar's printed shape. On a cone (a Champagne neck) that shape is a ring segment;
// a vertical line of the template becomes a line towards the cone's tip, so everything stands
// upright on the bottle, as the cone rolled out flat. The die line stays the band's own.
import { COLLAR_FRONT_DEGREES, type CollarBand, type CollarPattern, type Point } from './geometry';

/** The template keeps this far from the collar's top and bottom edge (the cut's tolerance). */
export const COLLAR_SAFE_MARGIN_MM = 1.5;

export interface CollarFrontArea {
  widthMm: number;
  heightMm: number;
  safeMarginMm: number;
}

/**
 * Where a collar template is designed, fixed by the bottle: the front of the neck (a third of
 * its circumference at the band's middle), as high as the paper (along the cone on a cone).
 */
export function collarFrontArea(band: CollarBand, pattern: CollarPattern): CollarFrontArea {
  const around = Math.PI * (band.bottomRadiusMm + band.topRadiusMm);
  return {
    widthMm: (around * COLLAR_FRONT_DEGREES) / 360,
    heightMm:
      pattern.kind === 'arc'
        ? pattern.outerRadiusMm - pattern.innerRadiusMm
        : band.topMm - band.bottomMm,
    safeMarginMm: COLLAR_SAFE_MARGIN_MM,
  };
}

/** Pixels as in ImageData: RGBA, rows top to bottom. */
export interface Raster {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/**
 * Draws the template's picture (`source`, straight, at `pxPerMm`) onto the print picture
 * (`target`, the ring segment's frame in the pattern's coordinates, at the same scale), over
 * what is there. Each target pixel looks up its point on the template: its angle around the
 * cone's tip gives the position along the band (measured at the band's middle radius), its
 * distance from the tip the height. The template is centred on the front (straight down from
 * the tip) and between the two edges.
 */
export function bendOntoArc(
  target: Raster,
  source: Raster,
  {
    pattern,
    apex,
    frame,
    pxPerMm,
  }: {
    pattern: Extract<CollarPattern, { kind: 'arc' }>;
    apex: Point;
    frame: { x: number; y: number; width: number; height: number };
    pxPerMm: number;
  },
): void {
  const widthMm = source.width / pxPerMm;
  const heightMm = source.height / pxPerMm;
  const middle = (pattern.innerRadiusMm + pattern.outerRadiusMm) / 2;
  const top = middle - heightMm / 2;
  const out = target.data;
  const pixels = source.data;
  for (let py = 0; py < target.height; py++) {
    const dy = frame.y + (py + 0.5) / pxPerMm - apex.y;
    for (let px = 0; px < target.width; px++) {
      const dx = frame.x + (px + 0.5) / pxPerMm - apex.x;
      const radius = Math.hypot(dx, dy);
      const along = Math.atan2(dx, dy) * middle;
      const sx = Math.floor((widthMm / 2 + along) * pxPerMm);
      const sy = Math.floor((radius - top) * pxPerMm);
      if (sx < 0 || sy < 0 || sx >= source.width || sy >= source.height) continue;
      const from = (sy * source.width + sx) * 4;
      const alpha = (pixels[from + 3] ?? 0) / 255;
      if (alpha === 0) continue;
      const to = (py * target.width + px) * 4;
      for (let channel = 0; channel < 3; channel++) {
        out[to + channel] =
          (pixels[from + channel] ?? 0) * alpha + (out[to + channel] ?? 0) * (1 - alpha);
      }
      out[to + 3] = 255;
    }
  }
}

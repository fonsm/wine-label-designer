// The collar sheet wrapped around the neck (the owner's decisions of 2026-12-07): the 3D preview's
// band texture is the band unrolled once around the neck, its middle on the front. Each of its
// pixels looks up its point on the printed sheet: on a straight strip straight across, on a cone
// by its angle and distance around the cone's tip (the cone rolled out flat, as it is printed).
// So the 3D bottle shows exactly what is printed.
import type { CollarBand } from './geometry';
import { arcApex } from './geometry';
import type { CollarSheet } from './sheet';

/** Pixels as in ImageData: RGBA, rows top to bottom. */
export interface Raster {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/**
 * Draws the sheet's picture (`source`, the whole sheet at pxPerMm) onto the band's texture
 * (`target`: its width once around the neck at the band's mean radius, its height the band's,
 * top row at the band's top), over what is there.
 */
export function wrapSheetOntoBand(
  target: Raster,
  source: Raster,
  { sheet, band, pxPerMm }: { sheet: CollarSheet; band: CollarBand; pxPerMm: number },
): void {
  const { pattern, origin } = sheet;
  const height = band.topMm - band.bottomMm;
  const meanRadius = (band.bottomRadiusMm + band.topRadiusMm) / 2;
  const apex = pattern.kind === 'arc' ? arcApex(pattern) : null;
  const out = target.data;
  const pixels = source.data;
  for (let py = 0; py < target.height; py++) {
    // From the band's top (row 0) down.
    const down = ((py + 0.5) / target.height) * height;
    for (let px = 0; px < target.width; px++) {
      // The angle around the neck, 0 on the front (the texture's middle).
      const theta = ((px + 0.5) / target.width - 0.5) * 2 * Math.PI;
      let x: number;
      let y: number;
      if (pattern.kind === 'strip' || !apex) {
        x = pattern.widthMm / 2 + theta * meanRadius;
        y = down;
      } else {
        // On the cone: the distance from its tip grows from the inner (top) to the outer edge;
        // the rolled-out angle is the angle around the neck times radius / distance.
        const rho =
          pattern.innerRadiusMm + (down / height) * (pattern.outerRadiusMm - pattern.innerRadiusMm);
        const radius =
          band.topRadiusMm + (down / height) * (band.bottomRadiusMm - band.topRadiusMm);
        const phi = (theta * radius) / rho;
        x = apex.x + rho * Math.sin(phi);
        y = apex.y + rho * Math.cos(phi);
      }
      const sx = Math.floor((x - origin.x) * pxPerMm);
      const sy = Math.floor((y - origin.y) * pxPerMm);
      if (sx < 0 || sy < 0 || sx >= source.width || sy >= source.height) continue;
      const from = (sy * source.width + sx) * 4;
      const alpha = (pixels[from + 3] ?? 0) / 255;
      if (alpha === 0) continue;
      const to = (py * target.width + px) * 4;
      for (let channel = 0; channel < 3; channel++) {
        out[to + channel] =
          (pixels[from + channel] ?? 0) * alpha + (out[to + channel] ?? 0) * (1 - alpha);
      }
      out[to + 3] = Math.max(out[to + 3] ?? 0, Math.round(alpha * 255));
    }
  }
}

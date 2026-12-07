// The collar sheet wrapped around the neck, for the 3D preview's band texture.
import { describe, expect, it } from 'vitest';
import { bottleShape } from '../templates/catalog';
import { referenceBordeaux } from '../templates/testing/referenceBottle';
import { collarBand } from './geometry';
import { collarSheet } from './sheet';
import type { Raster } from './template';
import { wrapSheetOntoBand } from './wrap';

const raster = (width: number, height: number): Raster => ({
  width,
  height,
  data: new Uint8ClampedArray(width * height * 4),
});

for (const [id, shape] of [
  ['champagne-750 (a cone)', () => bottleShape('champagne-750')],
  ['reference-bordeaux (a straight neck)', () => referenceBordeaux()],
] as const) {
  describe(`wrapSheetOntoBand: ${id}`, () => {
    const bottle = shape();
    const sheet = collarSheet(bottle);
    const band = collarBand(bottle);
    if (!sheet || !band) throw new Error('no collar');
    const pxPerMm = 2;
    const source = raster(Math.ceil(sheet.widthMm * pxPerMm), Math.ceil(sheet.heightMm * pxPerMm));
    // A red vertical line, 3 pixels wide, through the front's middle (the seal's centre), over
    // the whole sheet. (On the cone's wider part, one texture pixel covers slightly more than one
    // pixel of the sheet, so a one-pixel line could fall between two samples.)
    const column = Math.floor(sheet.seal.centre.x * pxPerMm);
    for (let y = 0; y < source.height; y++) {
      for (const x of [column - 1, column, column + 1]) {
        source.data.set([255, 0, 0, 255], (y * source.width + x) * 4);
      }
    }
    const around = Math.PI * (band.bottomRadiusMm + band.topRadiusMm);
    const target = raster(
      Math.round(around * pxPerMm),
      Math.round((band.topMm - band.bottomMm) * pxPerMm),
    );
    wrapSheetOntoBand(target, source, { sheet, band, pxPerMm });

    const red = (x: number, y: number) => target.data[(y * target.width + x) * 4] === 255;

    it("puts the front's middle in the middle of the texture (the bottle's front), on every row", () => {
      const middle = Math.floor(target.width / 2);
      for (let y = 0; y < target.height; y++) {
        const hit = [middle - 2, middle - 1, middle, middle + 1, middle + 2].some((x) => red(x, y));
        expect(hit, `row ${String(y)}`).toBe(true);
      }
    });

    it('leaves the rest of the band as it was (transparent parts of the sheet show nothing)', () => {
      expect(red(Math.floor(target.width / 4), Math.floor(target.height / 2))).toBe(false);
      expect(target.data[3]).toBe(0);
    });
  });
}

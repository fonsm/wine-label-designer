// Print from a design file (the owner's plan of 2026-12-08): the shop owner downloads an order's
// design file from Content → Files and opens it on the bottle's page in the admin. The print PDF
// is made here, in the browser, from the design, with the shop's bottle; the shopper's PDF is
// not needed, so a broken or altered one does not matter. Nothing is uploaded.
import type { Design } from '../model/schema';
import { LABEL_HEIGHT_MM, LABEL_WIDTH_MM } from '../print/geometry';
import type { BottleShape } from '../templates/bottles';
import { bottleShape } from '../templates/catalog';
import type { AdminBottle } from './api';
import { collarBottle } from './collar';

/** The bottle's shape for the print PDF: with the shop's collar height, as in the shop. */
export function printBottle(bottle: AdminBottle): BottleShape {
  return collarBottle(bottle) ?? bottleShape(bottle.shape);
}

export type PrintWarning =
  | { kind: 'otherBottle'; bottleId: string }
  | { kind: 'otherSize'; widthMm: number; heightMm: number };

/** Differences of a tenth of a millimetre or less are rounding, not another size. */
const SIZE_TOLERANCE_MM = 0.05;

/** What does not fit this bottle: the file is still printed as designed, with this bottle. */
export function printWarnings(design: Design, bottle: AdminBottle): PrintWarning[] {
  const warnings: PrintWarning[] = [];
  if (design.bottleId !== bottle.shape) {
    warnings.push({ kind: 'otherBottle', bottleId: design.bottleId });
  }
  const size = bottle.labelSize ?? { widthMm: LABEL_WIDTH_MM, heightMm: LABEL_HEIGHT_MM };
  const { widthMm, heightMm } = design.labelSize;
  if (
    Math.abs(widthMm - size.widthMm) > SIZE_TOLERANCE_MM ||
    Math.abs(heightMm - size.heightMm) > SIZE_TOLERANCE_MM
  ) {
    warnings.push({ kind: 'otherSize', widthMm, heightMm });
  }
  return warnings;
}

/** The PDF's name: the design file's, so it is found next to it. */
export function printFileName(designFileName: string): string {
  return `${designFileName.replace(/\.json$/i, '')}-print.pdf`;
}

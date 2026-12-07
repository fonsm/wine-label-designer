// Collar templates in the admin: the shop owner designs them on the bottle's collar sheet, band
// and seal as one shape exactly as printed (the owner's decisions of 2026-12-07), fixed by the
// bottle and its collar height. The designer works on a design whose label is that sheet's box.
import type { CollarSheet } from '../collar/sheet';
import type { CollarTemplateContent } from '../collar/templateFile';
import { shopCollar } from '../embed/config';
import { createEmptyDesign, type Design, type DesignElement } from '../model/schema';
import type { BottleShape } from '../templates/bottles';
import { bottleShape } from '../templates/catalog';
import type { AdminBottle } from './api';

/** The bottle's shape with the shop's collar height (as in the shop); null without a collar. */
export function collarBottle(bottle: AdminBottle): BottleShape | null {
  if (!bottle.collar) return null;
  const builtIn = bottleShape(bottle.shape);
  if (!builtIn.collar) return null;
  // The shop's warnings appear in the shop; here the built-in height is enough.
  const collar = shopCollar(
    bottle.collarHeightMm === null ? undefined : String(bottle.collarHeightMm),
    builtIn,
    [],
  );
  return { ...builtIn, collar };
}

const tenth = (mm: number) => Math.round(mm * 10) / 10;

/**
 * The designer's document for a collar template (the owner's decisions of 2026-12-07): the
 * bottle's whole collar sheet as printed (src/collar/sheet.ts), with the template's elements on
 * it (a template made for another bottle's sheet stays centred), on the bottle's shape.
 */
export function collarDesign(
  template: CollarTemplateContent | null,
  sheet: CollarSheet,
  bottleId: string,
): Design {
  const dx = template ? (sheet.widthMm - template.widthMm) / 2 : 0;
  const dy = template ? (sheet.heightMm - template.heightMm) / 2 : 0;
  const elements: DesignElement[] = (template?.elements ?? []).map((element) => ({
    ...element,
    x: tenth(element.x + dx),
    y: tenth(element.y + dy),
  }));
  return {
    ...createEmptyDesign(),
    labelSize: { widthMm: sheet.widthMm, heightMm: sheet.heightMm },
    bottleId,
    elements,
  };
}

/** The design's elements as a collar template's: null if it has a photo (it may not). */
export function collarElements(
  elements: readonly DesignElement[],
): CollarTemplateContent['elements'] | null {
  const kept = elements.filter(
    (element): element is Exclude<DesignElement, { type: 'image' }> => element.type !== 'image',
  );
  return kept.length === elements.length ? kept : null;
}

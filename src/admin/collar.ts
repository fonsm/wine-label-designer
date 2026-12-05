// Collar templates in the admin (the owner's plan, 2026-12-05): the shop owner designs them on
// the bottle's front area, fixed by the bottle and its collar height. The designer works on a
// design whose label is that front area.
import { collarBand, collarPattern } from '../collar/geometry';
import { collarFrontArea } from '../collar/template';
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

/** Where the bottle's collar templates are designed, to a tenth of a millimetre. */
export function collarArea(bottle: BottleShape): { widthMm: number; heightMm: number } {
  const band = collarBand(bottle);
  if (!band) throw new Error('The bottle has no collar.');
  const area = collarFrontArea(band, collarPattern(band));
  return { widthMm: tenth(area.widthMm), heightMm: tenth(area.heightMm) };
}

/**
 * The designer's document for a collar template: its elements on the front area (a template
 * made for another bottle stays centred), on the bottle's shape.
 */
export function collarDesign(
  template: CollarTemplateContent | null,
  area: { widthMm: number; heightMm: number },
  bottleId: string,
): Design {
  const dx = template ? (area.widthMm - template.widthMm) / 2 : 0;
  const dy = template ? (area.heightMm - template.heightMm) / 2 : 0;
  const elements: DesignElement[] = (template?.elements ?? []).map((element) => ({
    ...element,
    x: tenth(element.x + dx),
    y: tenth(element.y + dy),
  }));
  return { ...createEmptyDesign(), labelSize: { ...area }, bottleId, elements };
}

/** A collar template drawn alone (its preview): its elements on its background colour. */
export function collarPreviewDesign(template: CollarTemplateContent): Design {
  const background: DesignElement = {
    id: 'collar-background',
    type: 'shape',
    shape: 'rect',
    x: 0,
    y: 0,
    width: template.widthMm,
    height: template.heightMm,
    rotation: 0,
    opacity: 1,
    style: { fill: template.background, stroke: null, strokeWidthMm: 0, cornerRadiusMm: 0 },
  };
  return {
    ...createEmptyDesign(),
    labelSize: { widthMm: template.widthMm, heightMm: template.heightMm },
    elements: [background, ...template.elements],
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

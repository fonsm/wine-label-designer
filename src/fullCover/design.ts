// A design as a full cover's design area (docs/specs/full-cover-label.md): its panel colour, and
// the colours offered for it in "Back of the bottle".
import type { Design } from '../model/schema';

/** The label paper's colour: the panel's when the design has no background of its own. */
export const PAPER_COLOR = '#ffffff';

/** Swatches offered for the panel colour, at most. */
export const MAX_DESIGN_COLORS = 8;

const opaque = (color: string) => color.slice(0, 7).toLowerCase();

/**
 * The design's background colour: the fill of the lowest unturned shape that covers the whole
 * label. None when the paper shows.
 */
export function labelBackground(design: Design): string | null {
  const { widthMm, heightMm } = design.labelSize;
  for (const element of design.elements) {
    if (element.type !== 'shape' || !element.style.fill || element.rotation !== 0) continue;
    const covers =
      element.x <= 0 &&
      element.y <= 0 &&
      element.x + element.width >= widthMm &&
      element.y + element.height >= heightMm;
    if (covers) return opaque(element.style.fill);
  }
  return null;
}

/** The colours of the design's texts, shapes and graphics, each once, back to front. */
export function designColors(design: Design): string[] {
  const colors: string[] = [];
  const add = (color: string | null | undefined) => {
    if (!color) return;
    const each = opaque(color);
    if (/^#[0-9a-f]{6}$/.test(each) && !colors.includes(each)) colors.push(each);
  };
  for (const element of design.elements) {
    if (element.type === 'text') add(element.style.color);
    else if (element.type === 'shape') {
      add(element.style.fill);
      add(element.style.stroke);
    } else if (element.type === 'graphic') add(element.style.color);
  }
  return colors.slice(0, MAX_DESIGN_COLORS);
}

/**
 * The design as a full cover. Its panel colour: the design's own (a full-cover template's), else
 * its background colour, else the paper's.
 */
export function asFullCover(design: Design): Design {
  if (design.labelKind === 'fullCover' && design.fullCover) return design;
  return {
    ...design,
    labelKind: 'fullCover',
    fullCover: { panelColor: labelBackground(design) ?? PAPER_COLOR },
  };
}

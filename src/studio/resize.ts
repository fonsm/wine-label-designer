// Lays a label template out again for a bottle whose label is lower or higher (the width stays):
// the first draft of a library template in another label size (docs/specs/design-studio.md,
// "Library templates in other label sizes"). Everything moves and shrinks in proportion to the
// label with its bleed; only what runs from edge to edge is stretched, so no gap opens there.
// Pure function; scripts/studio-library.mjs writes the files, and every draft is looked at.
import type { Design, DesignElement } from '../model/schema';
import { BLEED_MM, SAFE_MARGIN_MM } from '../print/geometry';
import { MIN_FONT_SIZE_PT } from './check';

const EPSILON = 1e-6;
const round = (value: number, digits = 2) => Number(value.toFixed(digits));

export function resizeHeight(design: Design, heightMm: number): Design {
  const { widthMm, heightMm: from } = design.labelSize;
  const scale = (heightMm + 2 * BLEED_MM) / (from + 2 * BLEED_MM);
  const down = (y: number) => -BLEED_MM + (y + BLEED_MM) * scale;

  const resized = (element: DesignElement): DesignElement => {
    const sideways = element.rotation === 90 || element.rotation === 270;
    const middle = down(element.y + element.height / 2);
    const placed = (width: number, height: number, x: number) => ({
      x: round(x),
      y: round(middle - height / 2),
      width: round(width),
      height: round(height),
    });

    if (element.type === 'text') {
      const width = sideways ? element.width * scale : element.width;
      const height = sideways ? element.height : element.height * scale;
      const box = placed(width, height, element.x + (element.width - width) / 2);
      if (element.rotation === 0) {
        const lowest = heightMm - SAFE_MARGIN_MM - box.height;
        box.y = round(Math.max(SAFE_MARGIN_MM, Math.min(box.y, lowest)));
      }
      const fontSizePt = Math.max(
        Math.min(MIN_FONT_SIZE_PT, element.style.fontSizePt),
        round(element.style.fontSizePt * scale, 1),
      );
      return { ...element, ...box, style: { ...element.style, fontSizePt } };
    }

    if (element.type === 'shape' && element.shape !== 'ellipse') {
      return { ...element, ...placed(element.width, element.height * scale, element.x) };
    }

    const atLeft = element.x <= -BLEED_MM + EPSILON;
    const atRight = element.x + element.width >= widthMm + BLEED_MM - EPSILON;
    if (atLeft && atRight) {
      const box = placed(element.width, element.height * scale, element.x);
      return element.type === 'graphic'
        ? { ...element, ...box, style: { ...element.style, fit: 'stretch' } }
        : { ...element, ...box };
    }
    const width = element.width * scale;
    let x = widthMm / 2 + (element.x - widthMm / 2) * scale;
    if (atLeft) x = element.x;
    if (atRight) x = element.x + element.width - width;
    return { ...element, ...placed(width, element.height * scale, x) };
  };

  return {
    ...structuredClone(design),
    labelSize: { widthMm, heightMm },
    elements: design.elements.map((element) => resized(structuredClone(element))),
  };
}

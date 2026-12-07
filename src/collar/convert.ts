// Collar templates of version 6 and 7 (a straight front area and a separate seal) onto the collar
// sheet of version 8 (the owner's decisions of 2026-12-07): the front area was centred on the
// band's front between its edges, the seal's square on the seal's circle. Works on unchecked
// data; what it does not understand stays as it is, for the format check to refuse.
import type { CollarSheet } from './sheet';

type Raw = Record<string, unknown>;

const isRecord = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Elements moved by dx, dy (anything else unchanged). */
function moved(elements: unknown, dx: number, dy: number): unknown {
  if (!Array.isArray(elements)) return elements;
  return elements.map((element: unknown) =>
    isRecord(element) && typeof element.x === 'number' && typeof element.y === 'number'
      ? { ...element, x: element.x + dx, y: element.y + dy }
      : element,
  );
}

/** A version 7 collar template (raw) as a version 8 one on this bottle's sheet. */
export function sheetTemplateFromV7(template: Raw, sheet: CollarSheet): Raw {
  const width = typeof template.widthMm === 'number' ? template.widthMm : 0;
  const height = typeof template.heightMm === 'number' ? template.heightMm : 0;
  // The band's paper height at the front: its top edge to its middle line, twice.
  const paper = 2 * (sheet.seal.centre.y - sheet.frontTop.y);
  const band = moved(
    template.elements,
    sheet.frontTop.x - width / 2,
    sheet.frontTop.y + (paper - height) / 2,
  );
  const seal = isRecord(template.seal) ? template.seal : null;
  const sealSize = typeof seal?.diameterMm === 'number' ? seal.diameterMm : sheet.seal.diameterMm;
  const sealElements = seal
    ? moved(
        seal.elements ?? [],
        sheet.seal.centre.x - sealSize / 2,
        sheet.seal.centre.y - sealSize / 2,
      )
    : [];
  return {
    ...template,
    seal: seal ? { photo: seal.photo === true } : null,
    widthMm: sheet.widthMm,
    heightMm: sheet.heightMm,
    elements:
      Array.isArray(band) && Array.isArray(sealElements)
        ? [...(band as unknown[]), ...(sealElements as unknown[])]
        : band,
  };
}

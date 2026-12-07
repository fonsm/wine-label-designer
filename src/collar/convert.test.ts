// Converting a version 7 collar template (a front area and a separate seal) onto the collar sheet
// (version 8, the owner's decisions of 2026-12-07).
import { describe, expect, it } from 'vitest';
import { bottleShape } from '../templates/catalog';
import { sheetTemplateFromV7 } from './convert';
import { collarSheet } from './sheet';

const sheet = collarSheet(bottleShape('champagne-750'));
if (!sheet) throw new Error('no sheet');
const box = (id: string, x: number, y: number) => ({
  id,
  type: 'shape',
  x,
  y,
  width: 10,
  height: 4,
});

describe('sheetTemplateFromV7', () => {
  const paper = 2 * (sheet.seal.centre.y - sheet.frontTop.y);

  it("moves the band's elements from the front area to the front of the sheet's band", () => {
    const v7 = { id: 'gold', seal: null, widthMm: 50, heightMm: 16, elements: [box('bar', 0, 0)] };
    const v8 = sheetTemplateFromV7(v7, sheet);
    expect(v8).toMatchObject({
      id: 'gold',
      seal: null,
      widthMm: sheet.widthMm,
      heightMm: sheet.heightMm,
    });
    // The front area was centred on the band's front, between its edges.
    expect(v8.elements).toEqual([
      {
        ...box('bar', 0, 0),
        x: sheet.frontTop.x - 25,
        y: sheet.frontTop.y + (paper - 16) / 2,
      },
    ]);
  });

  it("moves the seal's elements to the seal's place, centred, and keeps its photo spot", () => {
    const v7 = {
      id: 'gold',
      seal: { diameterMm: 36, photo: true, elements: [box('year', 10, 12)] },
      widthMm: 50,
      heightMm: 16,
      elements: [box('bar', 0, 0)],
    };
    const v8 = sheetTemplateFromV7(v7, sheet);
    expect(v8.seal).toEqual({ photo: true });
    expect(v8.elements as unknown[]).toHaveLength(2);
    expect((v8.elements as unknown[])[1]).toEqual({
      ...box('year', 10, 12),
      x: sheet.seal.centre.x - 18 + 10,
      y: sheet.seal.centre.y - 18 + 12,
    });
  });

  it('leaves what it does not understand for the format check to refuse', () => {
    const odd = { id: 'gold', seal: null, widthMm: 50, heightMm: 16, elements: 'nope' };
    expect(sheetTemplateFromV7(odd, sheet).elements).toBe('nope');
  });
});

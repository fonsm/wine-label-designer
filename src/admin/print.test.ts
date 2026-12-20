import { describe, expect, it } from 'vitest';
import { createEmptyDesign } from '../model/schema';
import { LABEL_HEIGHT_MM, LABEL_WIDTH_MM } from '../print/geometry';
import { bottleShape } from '../templates/catalog';
import type { AdminBottle } from './api';
import { collarBottle } from './collar';
import { bottleForDesign, printBottle, printFileName, printWarnings } from './print';

const bottle = (patch: Partial<AdminBottle> = {}): AdminBottle => ({
  id: 'gid://shopify/Metaobject/3',
  handle: 'sekt',
  name: 'Riesling',
  shape: 'schlegel-750',
  labelSize: { widthMm: 90, heightMm: 120 },
  templateIds: [],
  collar: true,
  collarHeightMm: 30,
  collarTemplateIds: [],
  glassColor: null,
  capsuleColor: null,
  ...patch,
});

const design = (patch: Partial<ReturnType<typeof createEmptyDesign>> = {}) => ({
  ...createEmptyDesign(),
  bottleId: 'schlegel-750',
  labelSize: { widthMm: 90, heightMm: 120 },
  ...patch,
});

describe('printBottle: the shape the print PDF uses', () => {
  it("is the shop's bottle with its collar height, as in the shop", () => {
    expect(printBottle(bottle())).toEqual(collarBottle(bottle()));
    expect(printBottle(bottle()).collar).not.toEqual(bottleShape('schlegel-750').collar);
  });

  it('is the built-in bottle when the shop offers no collar on it', () => {
    expect(printBottle(bottle({ collar: false }))).toEqual(bottleShape('schlegel-750'));
  });
});

describe('printWarnings: a design file that does not fit this bottle', () => {
  it('has none for a design made for this bottle at its label size', () => {
    expect(printWarnings(design(), bottle())).toEqual([]);
  });

  it('says when the design was made for another bottle', () => {
    expect(printWarnings(design({ bottleId: 'champagne-750' }), bottle())).toEqual([
      { kind: 'otherBottle', bottleId: 'champagne-750' },
    ]);
  });

  it("says when its label size is not the bottle's (the standard size if the shop sets none)", () => {
    expect(printWarnings(design({ labelSize: { widthMm: 100, heightMm: 80 } }), bottle())).toEqual([
      { kind: 'otherSize', widthMm: 100, heightMm: 80 },
    ]);
    const standard = design({ labelSize: { widthMm: LABEL_WIDTH_MM, heightMm: LABEL_HEIGHT_MM } });
    expect(printWarnings(standard, bottle({ labelSize: null }))).toEqual([]);
  });
});

describe('bottleForDesign: the page finds the bottle by itself', () => {
  const riesling = bottle({ id: 'riesling', collar: false });
  const withCollar = bottle({ id: 'collar' });
  const lower = bottle({ id: 'lower', labelSize: { widthMm: 90, heightMm: 110 } });
  const champagne = bottle({ id: 'champagne', shape: 'champagne-750' });

  it('is the bottle of its shape and label size', () => {
    expect(bottleForDesign(design(), [champagne, lower, riesling])?.id).toBe('riesling');
    const low = design({ labelSize: { widthMm: 90, heightMm: 110 } });
    expect(bottleForDesign(low, [champagne, riesling, lower])?.id).toBe('lower');
  });

  it('with a collar label, one that offers the collar label', () => {
    const collar = { enabled: true, text: 'Riesling', background: '#ffffff' };
    const ordered = { ...design(), collar } as ReturnType<typeof design>;
    expect(bottleForDesign(ordered, [riesling, withCollar])?.id).toBe('collar');
    expect(bottleForDesign(design(), [riesling, withCollar])?.id).toBe('riesling');
  });

  it('is the nearest one if none fits exactly (the page then warns), or none without bottles', () => {
    const other = design({ labelSize: { widthMm: 100, heightMm: 80 } });
    expect(bottleForDesign(other, [champagne, lower])?.id).toBe('lower');
    expect(bottleForDesign(design({ bottleId: 'burgundy-750' }), [champagne])?.id).toBe(
      'champagne',
    );
    expect(bottleForDesign(design(), [])).toBeUndefined();
  });
});

describe('printFileName', () => {
  it("follows the design file's name, so the PDF is found next to it", () => {
    expect(printFileName('order-1016-design-12340d09-06f2-4e7e-a292-555333ec0af6.json')).toBe(
      'order-1016-design-12340d09-06f2-4e7e-a292-555333ec0af6-print.pdf',
    );
    expect(printFileName('wine-label-design.json')).toBe('wine-label-design-print.pdf');
    expect(printFileName('design')).toBe('design-print.pdf');
  });
});

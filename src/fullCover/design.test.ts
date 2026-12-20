import { describe, expect, it } from 'vitest';
import { createEmptyDesign, type Design, type DesignElement } from '../model/schema';
import { fullCoverDesign, sampleDesign } from '../model/testing/fixtures';
import { asFullCover, designColors, labelBackground, PAPER_COLOR } from './design';

const shape = (id: string, fill: string | null, box = { x: -3, y: -3, width: 96, height: 126 }) =>
  ({
    id,
    type: 'shape',
    ...box,
    rotation: 0,
    opacity: 1,
    shape: 'rect',
    style: { fill, stroke: null, strokeWidthMm: 0, cornerRadiusMm: 0 },
  }) as DesignElement;

const withElements = (...elements: DesignElement[]): Design => ({
  ...createEmptyDesign(),
  elements,
});

describe("labelBackground: the design's background colour", () => {
  it('is the fill of the lowest shape that covers the whole label', () => {
    expect(labelBackground(withElements(shape('bg', '#1E3A2Bff'), shape('top', '#ff0000')))).toBe(
      '#1e3a2b',
    );
  });

  it('is none without such a shape (the paper shows)', () => {
    expect(labelBackground(createEmptyDesign())).toBeNull();
    expect(labelBackground(withElements(shape('outline', null)))).toBeNull();
    const small = shape('small', '#ff0000', { x: 10, y: 10, width: 20, height: 20 });
    expect(labelBackground(withElements(small))).toBeNull();
  });
});

describe('designColors: the swatches for the panel colour', () => {
  it("are the design's colours, each once, without transparency, back to front", () => {
    const colors = designColors(sampleDesign());
    expect(colors).toContain('#7b1e3a');
    expect(colors).toContain('#1a1a1a');
    expect(new Set(colors).size).toBe(colors.length);
    expect(colors.every((color) => /^#[0-9a-f]{6}$/.test(color))).toBe(true);
  });

  it('are at most eight', () => {
    const many = Array.from({ length: 12 }, (_, index) =>
      shape(`s${String(index)}`, `#0000${(index + 16).toString(16)}`),
    );
    expect(designColors(withElements(...many))).toHaveLength(8);
  });
});

describe('asFullCover: a design started as a full cover', () => {
  it("keeps a full cover's own panel colour (a full-cover template's)", () => {
    expect(asFullCover(fullCoverDesign('#123456')).fullCover).toEqual({ panelColor: '#123456' });
  });

  it("gets the design's background colour, else the paper's", () => {
    const green = asFullCover(withElements(shape('bg', '#1e3a2b')));
    expect(green.labelKind).toBe('fullCover');
    expect(green.fullCover).toEqual({ panelColor: '#1e3a2b' });
    expect(asFullCover(createEmptyDesign()).fullCover).toEqual({ panelColor: PAPER_COLOR });
  });
});

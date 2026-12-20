import { describe, expect, it } from 'vitest';
import type { Design, DesignElement } from '../model/schema';
import { resizeHeight } from './resize';
import { sampleDesign, sampleText } from './testing';

const base = { rotation: 0, opacity: 1 };
const graphic = (id: string, box: [number, number, number, number], rotation = 0) =>
  ({
    ...base,
    rotation,
    id,
    type: 'graphic',
    x: box[0],
    y: box[1],
    width: box[2],
    height: box[3],
    graphicId: 'heart',
    style: { color: null, fit: 'contain' },
  }) as DesignElement;
const find = (design: Design, id: string) => {
  const element = design.elements.find((each) => each.id === id);
  if (!element) throw new Error(id);
  return element;
};
const K = 116 / 126;

describe('resizeHeight (a label laid out again for a lower bottle label)', () => {
  it('keeps the width, and a full picture still reaches every bleed edge', () => {
    const small = resizeHeight(sampleDesign([graphic('all', [-3, -3, 96, 126])]), 110);
    expect(small.labelSize).toEqual({ widthMm: 90, heightMm: 110 });
    expect(find(small, 'all')).toMatchObject({ x: -3, y: -3, width: 96, height: 116 });
    // Without this, "contain" would leave a gap at the sides.
    expect(find(small, 'all')).toMatchObject({ style: { fit: 'stretch' } });
  });

  it('makes a free drawing smaller without distorting it, around the middle of the label', () => {
    const small = find(resizeHeight(sampleDesign([graphic('a', [5, 17, 40, 40])]), 110), 'a');
    expect(small.width).toBeCloseTo(40 * K, 2);
    expect(small.height).toBeCloseTo(small.width, 2);
    expect(small.x + small.width / 2).toBeCloseTo(45 - 20 * K, 1);
    expect(small.y).toBeCloseTo(-3 + 20 * K, 2);
    expect(small).toMatchObject({ style: { fit: 'contain' } });
  });

  it('keeps a drawing that runs over one edge at that edge', () => {
    const left = find(resizeHeight(sampleDesign([graphic('a', [-3, 20, 50, 50])]), 110), 'a');
    expect(left.x).toBe(-3);
    const right = find(resizeHeight(sampleDesign([graphic('a', [43, 20, 50, 50])]), 110), 'a');
    expect(right.x + right.width).toBeCloseTo(93, 5);
  });

  it('keeps the texts wide, a little smaller, never below 6 pt, and inside the safe margin', () => {
    const design = sampleDesign([
      sampleText('title', { x: 6, y: 80, width: 78, height: 20 }, { fontSizePt: 20 }),
      sampleText('small', { x: 6, y: 111.5, width: 78, height: 5.5 }, { fontSizePt: 6.2 }),
    ]);
    const small = resizeHeight(design, 110);
    const title = find(small, 'title');
    expect(title).toMatchObject({ x: 6, width: 78, style: { fontSizePt: 18.4 } });
    expect(title.height).toBeCloseTo(20 * K, 2);
    const line = find(small, 'small');
    expect(line).toMatchObject({ style: { fontSizePt: 6 } });
    expect(line.y + line.height).toBeLessThanOrEqual(107);
  });

  it('never changes the design it is given', () => {
    const design = sampleDesign([graphic('all', [-3, -3, 96, 126])]);
    const before = structuredClone(design);
    resizeHeight(design, 110);
    expect(design).toEqual(before);
  });
});

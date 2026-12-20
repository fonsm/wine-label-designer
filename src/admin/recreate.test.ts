import { describe, expect, it } from 'vitest';
import { sampleDesign, sampleText } from '../studio/testing';
import { LIBRARY } from '../templates/library';
import type { DesignElement } from '../model/schema';
import { newIssues, pictureChange, recreated } from './recreate';

const graphic = (id: string, box: [number, number, number, number]): DesignElement => ({
  id,
  type: 'graphic',
  graphicId: 'frame-classic',
  x: box[0],
  y: box[1],
  width: box[2],
  height: box[3],
  rotation: 0,
  opacity: 1,
  style: { color: '#000000', fit: 'contain' },
});

describe('recreated', () => {
  it("lays a template out for another label height, with the bottle's shape; the original stays", () => {
    const source = LIBRARY.find((each) => each.id === 'nussknacker')?.design;
    if (!source) throw new Error('nussknacker');
    const before = JSON.stringify(source);
    const next = recreated(source, {
      shape: 'champagne-750',
      labelSize: { widthMm: 90, heightMm: 100 },
    });
    expect(next.labelSize).toEqual({ widthMm: 90, heightMm: 100 });
    expect(next.bottleId).toBe('champagne-750');
    expect(next.templateId).toBe('nussknacker');
    expect(next.elements).toHaveLength(source.elements.length);
    expect(JSON.stringify(source)).toBe(before);
  });
});

describe('newIssues', () => {
  it('names only what the new layout breaks, not what the original had already', () => {
    const small = sampleText('wine', { x: 8, y: 60, width: 74 }, { fontSizePt: 4 });
    const outside = sampleText('estate', { x: 0, y: 8, width: 74 });
    const source = sampleDesign([small]);
    expect(newIssues(source, sampleDesign([small]))).toEqual([]);
    expect(newIssues(source, sampleDesign([small, outside])).map((issue) => issue.code)).toEqual([
      'bounds',
    ]);
  });
});

describe('pictureChange', () => {
  it('says how much lower (or higher) the most changed picture is, in percent', () => {
    const from = sampleDesign([graphic('a', [-3, -3, 96, 100]), graphic('b', [5, 5, 40, 40])]);
    const to = sampleDesign([graphic('a', [-3, -3, 96, 84]), graphic('b', [8, 5, 34, 34])]);
    expect(pictureChange(from, to)).toBe(-16);
    expect(pictureChange(to, from)).toBe(19);
    expect(pictureChange(from, from)).toBe(0);
  });
});

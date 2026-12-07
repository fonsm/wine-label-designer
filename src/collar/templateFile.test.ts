// A collar template as the shop stores it ("Collar template" entry, its field "design").
import { describe, expect, it } from 'vitest';
import { CURRENT_SCHEMA_VERSION, DESIGN_FILE_FORMAT } from '../model/schema';
import {
  COLLAR_TEMPLATE_FORMAT,
  collarPreviewDesign,
  collarTemplateFile,
  parseCollarTemplateFile,
} from './templateFile';

const bar = {
  id: 'bar',
  type: 'shape',
  shape: 'rect',
  x: 5,
  y: 3,
  width: 40,
  height: 10,
  rotation: 0,
  opacity: 1,
  style: { fill: '#7b1e3a', stroke: null, strokeWidthMm: 0, cornerRadiusMm: 0 },
} as const;

describe('collar template files', () => {
  it('stores its default background, seal, front area and elements, and reads them back', () => {
    const file = collarTemplateFile({
      background: '#f2ede4',
      seal: null,
      widthMm: 50,
      heightMm: 16,
      elements: [bar],
    });
    expect(file).toEqual({
      format: COLLAR_TEMPLATE_FORMAT,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      background: '#f2ede4',
      seal: null,
      widthMm: 50,
      heightMm: 16,
      elements: [bar],
    });
    expect(parseCollarTemplateFile(JSON.parse(JSON.stringify(file)))).toEqual({
      background: '#f2ede4',
      seal: null,
      widthMm: 50,
      heightMm: 16,
      elements: [bar],
    });
  });

  it.each([
    ['a label design', { format: DESIGN_FILE_FORMAT }],
    ['a label design (former name)', { format: 'dl-school-wine-label' }],
    ['a newer version', { schemaVersion: CURRENT_SCHEMA_VERSION + 1 }],
    ['a background that is not #rrggbb', { background: 'red' }],
    ['a photo', { elements: [{ ...bar, type: 'image', assetId: 'a', style: { fit: 'cover' } }] }],
    ['an unknown field', { extra: true }],
  ])('refuses %s', (_, patch) => {
    const file = {
      ...collarTemplateFile({
        background: '#ffffff',
        seal: null,
        widthMm: 50,
        heightMm: 16,
        elements: [bar],
      }),
      ...patch,
    };
    expect(parseCollarTemplateFile(file)).toBeNull();
  });

  it('is named after the maker (Fonsultancy); reads those saved under the former name', () => {
    expect(COLLAR_TEMPLATE_FORMAT).toBe('fonsultancy-wine-collar');
    const content = {
      background: '#f2ede4',
      seal: null,
      widthMm: 50,
      heightMm: 16,
      elements: [bar],
    };
    const old = { ...collarTemplateFile(content), format: 'dl-school-wine-collar' };
    expect(parseCollarTemplateFile(old)).toEqual(content);
  });

  it('reads a version 6 file (its seal was yes/no and never drawn) as without seal', () => {
    const v6 = {
      ...collarTemplateFile({
        background: '#ffffff',
        seal: null,
        widthMm: 50,
        heightMm: 16,
        elements: [bar],
      }),
      schemaVersion: 6,
      seal: false,
    };
    expect(parseCollarTemplateFile(v6)?.seal).toBeNull();
    expect(parseCollarTemplateFile({ ...v6, schemaVersion: 5 })).toBeNull();
  });

  it('stores a seal with its own design and photo spot, and reads it back', () => {
    const seal = { diameterMm: 36, photo: true, elements: [{ ...bar, id: 'ring' }] };
    const file = collarTemplateFile({
      background: '#ffffff',
      seal,
      widthMm: 50,
      heightMm: 16,
      elements: [bar],
    });
    expect(parseCollarTemplateFile(JSON.parse(JSON.stringify(file)))?.seal).toEqual(seal);
  });

  it('refuses what is not an object', () => {
    expect(parseCollarTemplateFile(null)).toBeNull();
    expect(parseCollarTemplateFile('{}')).toBeNull();
  });
});

describe('collarPreviewDesign (the template drawn alone, for its preview)', () => {
  it('draws the background colour under the elements', () => {
    const design = collarPreviewDesign({
      background: '#1d1a2b',
      seal: null,
      widthMm: 50,
      heightMm: 16,
      elements: [bar],
    });
    expect(design.labelSize).toEqual({ widthMm: 50, heightMm: 16 });
    expect(design.elements[0]).toMatchObject({
      type: 'shape',
      x: 0,
      y: 0,
      width: 50,
      height: 16,
      style: { fill: '#1d1a2b' },
    });
    expect(design.elements[1]).toEqual(bar);
  });

  it('with a seal: the seal centred on the band, on its circle, the picture tall enough for it', () => {
    const year = { ...bar, id: 'year', x: 6, y: 10, width: 24, height: 8 };
    const design = collarPreviewDesign({
      background: '#1d1a2b',
      seal: { diameterMm: 36, photo: false, elements: [year] },
      widthMm: 50,
      heightMm: 16,
      elements: [bar],
    });
    // The seal (36 mm) reaches 10 mm above and below the band (16 mm): everything moves down 10.
    expect(design.labelSize).toEqual({ widthMm: 50, heightMm: 36 });
    expect(design.elements.map((element) => element.id)).toEqual([
      'collar-background',
      'bar',
      'seal-background',
      'year',
    ]);
    expect(design.elements[0]).toMatchObject({ x: 0, y: 10, width: 50, height: 16 });
    expect(design.elements[1]).toMatchObject({ x: 5, y: 13 });
    // The seal's circle in the background colour, centred on the band's middle.
    expect(design.elements[2]).toMatchObject({
      type: 'shape',
      shape: 'ellipse',
      x: 7,
      y: 0,
      width: 36,
      height: 36,
      style: { fill: '#1d1a2b' },
    });
    // The seal's elements, from its square's corner.
    expect(design.elements[3]).toMatchObject({ x: 7 + 6, y: 0 + 10 });
  });
});

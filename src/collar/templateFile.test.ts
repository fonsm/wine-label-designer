// A collar template as the shop stores it ("Collar template" entry, its field "design"). Since
// version 8 it is one design on the collar sheet (the owner's decisions of 2026-12-07); stored
// versions 6 and 7 are converted onto the bottle's sheet when read.
import { describe, expect, it } from 'vitest';
import { DESIGN_FILE_FORMAT } from '../model/schema';
import { bottleShape } from '../templates/catalog';
import { collarSheet } from './sheet';
import {
  COLLAR_TEMPLATE_FORMAT,
  COLLAR_TEMPLATE_VERSION,
  collarTemplateFile,
  parseCollarTemplateFile,
  type CollarTemplateContent,
} from './templateFile';

const bottle = bottleShape('champagne-750');
const sheet = collarSheet(bottle);
if (!sheet) throw new Error('no sheet');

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

const content = (patch: Partial<CollarTemplateContent> = {}): CollarTemplateContent => ({
  background: '#f2ede4',
  seal: null,
  widthMm: sheet.widthMm,
  heightMm: sheet.heightMm,
  elements: [bar],
  ...patch,
});

describe('collar template files', () => {
  it('stores its default background, seal, sheet size and elements, and reads them back', () => {
    const file = collarTemplateFile(content({ seal: { photo: true } }));
    expect(file).toEqual({
      format: COLLAR_TEMPLATE_FORMAT,
      schemaVersion: COLLAR_TEMPLATE_VERSION,
      background: '#f2ede4',
      seal: { photo: true },
      widthMm: sheet.widthMm,
      heightMm: sheet.heightMm,
      elements: [bar],
    });
    expect(parseCollarTemplateFile(JSON.parse(JSON.stringify(file)), bottle)).toEqual(
      content({ seal: { photo: true } }),
    );
  });

  it.each([
    ['a label design', { format: DESIGN_FILE_FORMAT }],
    ['a label design (former name)', { format: 'dl-school-wine-label' }],
    ['a newer version', { schemaVersion: COLLAR_TEMPLATE_VERSION + 1 }],
    ['a background that is not #rrggbb', { background: 'red' }],
    ['a photo', { elements: [{ ...bar, type: 'image', assetId: 'a', style: { fit: 'cover' } }] }],
    ['an unknown field', { extra: true }],
    [
      'a seal of version 7 in a version 8 file',
      { seal: { diameterMm: 36, photo: true, elements: [] } },
    ],
  ])('refuses %s', (_, patch) => {
    const file = { ...collarTemplateFile(content()), ...patch };
    expect(parseCollarTemplateFile(file, bottle)).toBeNull();
  });

  it('keeps its own version 8: the design ID (label designs, version 9) changes nothing here', () => {
    // As shops store them since 2026-12-07: read unchanged, never converted a second time.
    const stored = {
      format: COLLAR_TEMPLATE_FORMAT,
      schemaVersion: 8,
      background: '#f2ede4',
      seal: { photo: true },
      widthMm: sheet.widthMm,
      heightMm: sheet.heightMm,
      elements: [bar],
    };
    expect(parseCollarTemplateFile(stored, bottle)).toEqual(content({ seal: { photo: true } }));
  });

  it('is version 9 since texts can be aligned vertically (label designs, version 10)', () => {
    expect(COLLAR_TEMPLATE_VERSION).toBe(9);
    expect(collarTemplateFile(content()).schemaVersion).toBe(9);
  });

  it('is named after the maker (Fonsultancy); reads those saved under the former name', () => {
    expect(COLLAR_TEMPLATE_FORMAT).toBe('fonsultancy-wine-collar');
    const old = { ...collarTemplateFile(content()), format: 'dl-school-wine-collar' };
    expect(parseCollarTemplateFile(old, bottle)).toEqual(content());
  });

  it("converts a version 7 file (a front area and its own seal) onto the bottle's sheet", () => {
    const v7 = {
      format: COLLAR_TEMPLATE_FORMAT,
      schemaVersion: 7,
      background: '#f2ede4',
      seal: { diameterMm: 44, photo: true, elements: [{ ...bar, id: 'year', x: 2, y: 2 }] },
      widthMm: 50,
      heightMm: 16,
      elements: [bar],
    };
    const read = parseCollarTemplateFile(v7, bottle);
    expect(read?.seal).toEqual({ photo: true });
    expect(read?.widthMm).toBeCloseTo(sheet.widthMm, 6);
    expect(read?.elements.map((element) => element.id)).toEqual(['bar', 'year']);
    // The seal's element on the seal: from its square's corner.
    expect(read?.elements[1]?.x).toBeCloseTo(sheet.seal.centre.x - 22 + 2, 6);
    expect(read?.elements[1]?.y).toBeCloseTo(sheet.seal.centre.y - 22 + 2, 6);
  });

  it('converts a version 6 file (its seal was yes/no and never drawn) without seal', () => {
    const v6 = {
      ...collarTemplateFile(content()),
      schemaVersion: 6,
      seal: false,
      widthMm: 50,
      heightMm: 16,
    };
    expect(parseCollarTemplateFile(v6, bottle)?.seal).toBeNull();
    expect(parseCollarTemplateFile({ ...v6, schemaVersion: 5 }, bottle)).toBeNull();
  });

  it('cannot convert an older file for a bottle without a collar', () => {
    const v7 = { ...collarTemplateFile(content()), schemaVersion: 7, widthMm: 50, heightMm: 16 };
    expect(parseCollarTemplateFile(v7, { ...bottle, collar: null })).toBeNull();
  });

  it('refuses what is not an object', () => {
    expect(parseCollarTemplateFile(null, bottle)).toBeNull();
    expect(parseCollarTemplateFile('{}', bottle)).toBeNull();
  });
});

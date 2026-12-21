import { describe, expect, it } from 'vitest';
import { MIGRATIONS, migrateDesign, upgradeDesign, type Migrations } from './migrate';
import { sheetTemplateFromV7 } from '../collar/convert';
import { collarSheet } from '../collar/sheet';
import { bottleShape } from '../templates/catalog';
import { CURRENT_SCHEMA_VERSION, DEFAULT_BOTTLE_ID } from './schema';

describe('migrateDesign', () => {
  it('version 2 added the collar label, 3 letter spacing, 4 curved text, 5 graphics, 6 collar templates, 7 the seal, 8 the collar sheet, 9 the design ID, 10 vertical alignment, 11 text effects, 12 the full cover', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(12);
    expect(Object.keys(MIGRATIONS)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      '11',
    ]);
  });

  it('a version 11 design stays as it is: without labelKind it is a label', () => {
    const raw = { schemaVersion: 11, elements: [] };
    expect(migrateDesign(raw, 11)).toEqual({ ...raw, schemaVersion: 12 });
  });

  it('a version 10 design stays as it is: its texts have no effects', () => {
    const text = { id: 't', type: 'text', style: { align: 'center', verticalAlign: 'middle' } };
    const raw = { schemaVersion: 10, elements: [text] };
    expect(migrateDesign(raw, 10, MIGRATIONS, 11)).toEqual({ ...raw, schemaVersion: 11 });
  });

  it('a version 9 design stays as it is: its texts, without a vertical alignment, stay at the top', () => {
    const text = { id: 't', type: 'text', style: { align: 'center' } };
    const raw = { schemaVersion: 9, elements: [text] };
    expect(migrateDesign(raw, 9, MIGRATIONS, 10)).toEqual({ ...raw, schemaVersion: 10 });
  });

  it('a version 8 design stays as it is: it gets its design ID when it is next saved', () => {
    const raw = { schemaVersion: 8, collar: { enabled: false, text: '', background: '#ffffff' } };
    expect(migrateDesign(raw, 8, MIGRATIONS, 9)).toEqual({ ...raw, schemaVersion: 9 });
  });

  it("a version 7 collar template moves onto the collar sheet of the design's bottle", () => {
    const sheet = collarSheet(bottleShape('champagne-750'));
    if (!sheet) throw new Error('no sheet');
    const box = { id: 'bar', type: 'shape', x: 0, y: 0, width: 10, height: 4 };
    const template = {
      id: 'gold',
      seal: { diameterMm: 44, photo: true, elements: [{ ...box, id: 'year' }] },
      widthMm: 50,
      heightMm: 16,
      elements: [box],
    };
    const raw = {
      schemaVersion: 7,
      bottleId: 'champagne-750',
      collar: { enabled: true, text: '', background: '#ffffff', template },
    };
    expect(migrateDesign(raw, 7, MIGRATIONS, 8)).toEqual({
      ...raw,
      schemaVersion: 8,
      collar: { ...raw.collar, template: sheetTemplateFromV7(template, sheet) },
    });
  });

  it('a version 7 collar template on an unknown bottle moves onto the standard bottle’s sheet', () => {
    const sheet = collarSheet(bottleShape(DEFAULT_BOTTLE_ID));
    if (!sheet) throw new Error('no sheet');
    const template = { id: 'gold', seal: null, widthMm: 50, heightMm: 16, elements: [] };
    const raw = {
      schemaVersion: 7,
      bottleId: 'no-such-bottle',
      collar: { enabled: true, text: '', background: '#ffffff', template },
    };
    expect(migrateDesign(raw, 7).collar).toEqual({
      ...raw.collar,
      template: sheetTemplateFromV7(template, sheet),
    });
  });

  it('a version 7 design without a collar template stays as it is', () => {
    const raw = { schemaVersion: 7, collar: { enabled: false, text: '', background: '#ffffff' } };
    expect(migrateDesign(raw, 7, MIGRATIONS, 8)).toEqual({ ...raw, schemaVersion: 8 });
  });

  it("a version 6 collar template's seal (yes/no, never drawn) becomes no seal", () => {
    const template = { id: 'gold', seal: false, widthMm: 50, heightMm: 18, elements: [] };
    const raw = {
      schemaVersion: 6,
      collar: { enabled: true, text: '', background: '#ffffff', template },
    };
    expect(migrateDesign(raw, 6, MIGRATIONS, 7)).toEqual({
      schemaVersion: 7,
      collar: { ...raw.collar, template: { ...template, seal: null } },
    });
    const withSeal = { ...raw, collar: { ...raw.collar, template: { ...template, seal: true } } };
    expect(migrateDesign(withSeal, 6, MIGRATIONS, 7)).toEqual({
      schemaVersion: 7,
      collar: { ...raw.collar, template: { ...template, seal: null } },
    });
  });

  it('a version 6 design without a collar template stays as it is', () => {
    const raw = { schemaVersion: 6, collar: { enabled: false, text: '', background: '#ffffff' } };
    expect(migrateDesign(raw, 6, MIGRATIONS, 7)).toEqual({ ...raw, schemaVersion: 7 });
  });

  it('a version 5 design stays as it is: version 6 only adds collar templates', () => {
    const raw = {
      schemaVersion: 5,
      collar: { enabled: true, text: 'Anna', background: '#ffffff' },
    };
    expect(migrateDesign(raw, 5, MIGRATIONS, 6)).toEqual({ ...raw, schemaVersion: 6 });
  });

  it('a version 4 design stays as it is: version 5 only adds graphics', () => {
    const raw = { schemaVersion: 4, elements: [{ id: 't', type: 'text', style: {} }] };
    expect(migrateDesign(raw, 4, MIGRATIONS, 5)).toEqual({ ...raw, schemaVersion: 5 });
  });

  it('a version 1 design gets the collar label, switched off', () => {
    const upgraded = migrateDesign({ schemaVersion: 1, elements: [] }, 1, MIGRATIONS, 2);
    expect(upgraded).toEqual({
      schemaVersion: 2,
      elements: [],
      collar: { enabled: false, text: '', background: '#ffffff' },
    });
  });

  it('a version 2 design gets letter spacing 0 on its texts, and nothing else changes', () => {
    const text = { id: 't', type: 'text', style: { fontFamily: 'Inter', align: 'center' } };
    const shape = { id: 's', type: 'shape', style: { fill: '#ffffff' } };
    const upgraded = migrateDesign({ schemaVersion: 2, elements: [text, shape] }, 2, MIGRATIONS, 3);
    expect(upgraded).toEqual({
      schemaVersion: 3,
      elements: [{ ...text, style: { ...text.style, letterSpacingEm: 0 } }, shape],
    });
  });

  it('leaves broken version 2 data for the schema to report', () => {
    expect(migrateDesign({ schemaVersion: 2, elements: 'x' }, 2, MIGRATIONS, 3)).toEqual({
      schemaVersion: 3,
      elements: 'x',
    });
    expect(
      migrateDesign({ schemaVersion: 2, elements: [null, { type: 'text' }] }, 2, MIGRATIONS, 3),
    ).toEqual({
      schemaVersion: 3,
      elements: [null, { type: 'text' }],
    });
  });

  it('a version 3 design gets straight texts (curve 0), and nothing else changes', () => {
    const text = { id: 't', type: 'text', style: { letterSpacingEm: 0.1 } };
    const shape = { id: 's', type: 'shape', style: { fill: '#ffffff' } };
    expect(
      migrateDesign({ schemaVersion: 3, elements: [text, shape, null] }, 3, MIGRATIONS, 4),
    ).toEqual({
      schemaVersion: 4,
      elements: [{ ...text, style: { ...text.style, curveDeg: 0 } }, shape, null],
    });
  });

  it('returns a current-version design unchanged', () => {
    const raw = { schemaVersion: CURRENT_SCHEMA_VERSION, a: 1 };
    expect(migrateDesign(raw, CURRENT_SCHEMA_VERSION)).toEqual(raw);
  });

  it('applies each step in order and sets the new version', () => {
    const steps: Migrations = {
      1: (raw) => ({ ...raw, steps: ['1→2'] }),
      2: (raw) => ({ ...raw, steps: [...(raw.steps as string[]), '2→3'] }),
    };
    expect(migrateDesign({ schemaVersion: 1 }, 1, steps, 3)).toEqual({
      schemaVersion: 3,
      steps: ['1→2', '2→3'],
    });
  });

  it('throws if a step is missing', () => {
    expect(() => migrateDesign({ schemaVersion: 1 }, 1, {}, 2)).toThrow(/1 to 2/);
  });
});

describe('upgradeDesign (built-in templates and label studio files are read like opened files)', () => {
  it('upgrades the data of an older version to the current one', () => {
    const raw = { schemaVersion: 11, elements: [] };
    expect(upgradeDesign(raw)).toEqual({ ...raw, schemaVersion: CURRENT_SCHEMA_VERSION });
  });

  it('leaves the current version, a newer one and anything that is not a design unchanged', () => {
    for (const raw of [
      { schemaVersion: CURRENT_SCHEMA_VERSION, a: 1 },
      { schemaVersion: CURRENT_SCHEMA_VERSION + 1 },
      { schemaVersion: '11' },
      { schemaVersion: 0 },
      [1, 2],
      null,
      'design',
    ]) {
      expect(upgradeDesign(raw)).toEqual(raw);
    }
  });
});

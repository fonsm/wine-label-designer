import { describe, expect, it } from 'vitest';
import { CURRENT_SCHEMA_VERSION, DESIGN_FILE_FORMAT } from './schema';
import {
  MAX_DESIGN_FILE_BYTES,
  MAX_DESIGN_FILE_MB,
  parseDesignJson,
  readDesignFile,
  serializeDesign,
} from './serialize';
import { fullCoverDesign, sampleDesign } from './testing/fixtures';

const asFile = (text: string, name = 'design.json') =>
  new File([text], name, { type: 'application/json' });

describe('round trip', () => {
  it('opens a version 1 file (before the collar label) with the collar switched off', () => {
    const rest: Partial<ReturnType<typeof sampleDesign>> = sampleDesign();
    delete rest.collar;
    const json = JSON.stringify({ ...rest, schemaVersion: 1 });
    const loaded = parseDesignJson(json);
    expect(loaded.ok).toBe(true);
    if (loaded.ok) {
      expect(loaded.design.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
      expect(loaded.design.collar).toEqual({ enabled: false, text: '', background: '#ffffff' });
      expect(loaded.design.elements).toEqual(rest.elements);
    }
  });

  /** The sample design as an older version saved it: without these text style fields. */
  const older = (schemaVersion: number, fields: ('letterSpacingEm' | 'curveDeg')[]) => {
    const design = sampleDesign();
    return {
      ...design,
      schemaVersion,
      elements: design.elements.map((element) => {
        if (element.type !== 'text') return element;
        const style = Object.fromEntries(
          Object.entries(element.style).filter(([key]) => !(fields as string[]).includes(key)),
        );
        return { ...element, style };
      }),
    };
  };

  it('opens a version 2 file (before letter spacing) with letter spacing 0', () => {
    const loaded = parseDesignJson(JSON.stringify(older(2, ['letterSpacingEm', 'curveDeg'])));
    expect(loaded.ok && loaded.design).toEqual(sampleDesign());
  });

  it('opens a version 3 file (before curved text) with straight texts', () => {
    const loaded = parseDesignJson(JSON.stringify(older(3, ['curveDeg'])));
    expect(loaded.ok && loaded.design).toEqual(sampleDesign());
  });

  it('save then load gives an identical design', () => {
    const design = sampleDesign();
    expect(parseDesignJson(serializeDesign(design))).toEqual({ ok: true, design });
  });

  it('is stable: saving a loaded design gives byte-identical JSON', () => {
    const json = serializeDesign(sampleDesign());
    const loaded = parseDesignJson(json);
    if (!loaded.ok) throw new Error('load failed');
    expect(serializeDesign(loaded.design)).toBe(json);
  });

  it('works through a File, like a real save and load', async () => {
    const design = sampleDesign();
    expect(await readDesignFile(asFile(serializeDesign(design)))).toEqual({ ok: true, design });
  });

  it('writes the format marker and version first', () => {
    const json = serializeDesign(sampleDesign());
    expect(Object.keys(JSON.parse(json) as object).slice(0, 2)).toEqual([
      'format',
      'schemaVersion',
    ]);
    expect(json).toContain(`"format": "${DESIGN_FILE_FORMAT}"`);
  });
});

describe('invalid files', () => {
  it('invalid file: rejects text that is not JSON', () => {
    expect(parseDesignJson('not json {')).toEqual({
      ok: false,
      error: { code: 'INVALID_JSON', params: {} },
    });
  });

  it("the format's name is the maker's (Fonsultancy, the owner's decision of 2026-12-05)", () => {
    expect(DESIGN_FILE_FORMAT).toBe('fonsultancy-wine-label');
  });

  it("opens files saved under the maker's former name, with today's name", () => {
    const saved = JSON.parse(serializeDesign(sampleDesign())) as Record<string, unknown>;
    const old = { ...saved, format: 'dl-school-wine-label' };
    const loaded = parseDesignJson(JSON.stringify(old));
    expect(loaded).toMatchObject({ ok: true, design: { format: DESIGN_FILE_FORMAT } });
    // Also an old version under the old name.
    const v1 = parseDesignJson(
      JSON.stringify({ ...old, schemaVersion: 1, collar: undefined, elements: [] }),
    );
    expect(v1.ok).toBe(true);
  });

  it('invalid file: rejects JSON that is not a design file', () => {
    for (const json of ['[]', 'null', '42', '{"name":"other app"}', '{"format":"other"}']) {
      expect(parseDesignJson(json)).toMatchObject({ ok: false, error: { code: 'NOT_A_DESIGN' } });
    }
  });

  it('wrong version: rejects a newer schema version', () => {
    const json = serializeDesign(sampleDesign()).replace(
      `"schemaVersion": ${String(CURRENT_SCHEMA_VERSION)}`,
      `"schemaVersion": ${String(CURRENT_SCHEMA_VERSION + 1)}`,
    );
    expect(parseDesignJson(json)).toEqual({
      ok: false,
      error: {
        code: 'UNSUPPORTED_VERSION',
        params: { version: CURRENT_SCHEMA_VERSION + 1, supportedVersion: CURRENT_SCHEMA_VERSION },
      },
    });
  });

  it('wrong version: rejects a missing, zero, fractional or text version as invalid', () => {
    for (const version of [undefined, 0, 1.5, '1']) {
      const json = JSON.stringify({ ...sampleDesign(), schemaVersion: version });
      expect(parseDesignJson(json)).toMatchObject({
        ok: false,
        error: { code: 'INVALID_DESIGN', path: 'schemaVersion' },
      });
    }
  });

  it('missing fields: reports the first invalid field as a readable path', () => {
    const design = sampleDesign();
    const broken = {
      ...design,
      elements: design.elements.map((element, i) => {
        if (i !== 2) return element;
        const rest: Record<string, unknown> = { ...element };
        delete rest.height;
        return rest;
      }),
    };
    expect(parseDesignJson(JSON.stringify(broken))).toEqual({
      ok: false,
      error: { code: 'INVALID_DESIGN', params: {}, path: 'elements[2].height' },
    });
  });

  it('rejects files larger than the limit without reading them', async () => {
    const file = asFile('x'.repeat(MAX_DESIGN_FILE_BYTES + 1));
    expect(await readDesignFile(file)).toEqual({
      ok: false,
      error: { code: 'FILE_TOO_LARGE', params: { maxMegabytes: MAX_DESIGN_FILE_MB } },
    });
  });
});

describe('a design opens only as its kind (the full cover, version 12)', () => {
  const fullCover = serializeDesign(fullCoverDesign());
  const label = serializeDesign(sampleDesign());

  it('keeps the kind and the panel colour through saving and opening', () => {
    const loaded = parseDesignJson(fullCover, 'fullCover');
    expect(loaded.ok && loaded.design).toEqual(fullCoverDesign());
    expect(fullCover).not.toContain('Riesling');
  });

  it('opens a full cover only where a full cover is wanted', () => {
    expect(parseDesignJson(fullCover, 'label')).toEqual({
      ok: false,
      error: { code: 'FULL_COVER_NOT_OFFERED', params: {} },
    });
  });

  it('opens a label, also one saved before the full cover, only as a label', () => {
    const older = label.replace(
      `"schemaVersion": ${String(CURRENT_SCHEMA_VERSION)}`,
      '"schemaVersion": 11',
    );
    for (const text of [label, older]) {
      expect(parseDesignJson(text, 'label').ok).toBe(true);
      expect(parseDesignJson(text, 'fullCover')).toEqual({
        ok: false,
        error: { code: 'NOT_A_FULL_COVER', params: {} },
      });
    }
  });

  it('checks nothing about the kind when none is asked for (templates are sorted by their caller)', () => {
    expect(parseDesignJson(fullCover).ok).toBe(true);
    expect(parseDesignJson(label).ok).toBe(true);
  });

  it('"Open design" opens labels unless told otherwise (the app has no full cover yet)', async () => {
    const result = await readDesignFile(asFile(fullCover));
    expect(result).toEqual({ ok: false, error: { code: 'FULL_COVER_NOT_OFFERED', params: {} } });
    expect((await readDesignFile(asFile(fullCover), 'fullCover')).ok).toBe(true);
  });
});

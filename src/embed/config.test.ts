import { describe, expect, it } from 'vitest';
import { maxCollarHeightMm } from '../collar/geometry';
import { LABEL_HEIGHT_MM, LABEL_WIDTH_MM } from '../print/geometry';
import { BOTTLES, bottleShape, templateDesign } from '../templates/catalog';
import { COLLAR_TEMPLATE_VERSION } from '../collar/templateFile';
import { exampleWineInfo } from '../fullCover/testing/exampleWine';
import { parseEmbedConfig } from './config';

const parse = (input: Partial<Parameters<typeof parseEmbedConfig>[0]>, preferred = ['en-US']) =>
  parseEmbedConfig(
    {
      language: undefined,
      bottleId: undefined,
      collar: undefined,
      collarHeight: undefined,
      // The shop sends the bottle's label size (its own tests below).
      labelWidth: '90',
      labelHeight: '120',
      templatesJson: null,
      glassColor: undefined,
      capsuleColor: undefined,
      productJson: null,
      labelOption: undefined,
      labelValue: undefined,
      originalValue: undefined,
      ...input,
    },
    preferred,
  );

describe('parseEmbedConfig: language', () => {
  it("uses the shop's language, also with a region (de-DE)", () => {
    expect(parse({ language: 'de' }).language).toBe('de');
    expect(parse({ language: 'de-DE' }).language).toBe('de');
    expect(parse({ language: 'en' }, ['de']).language).toBe('en');
  });

  it("falls back to the browser language when the shop's language is not supported", () => {
    expect(parse({ language: 'fr' }, ['de-AT']).language).toBe('de');
    expect(parse({}, ['de']).language).toBe('de');
    expect(parse({ language: 'fr' }, ['it']).language).toBe('en');
  });
});

describe("parseEmbedConfig: the product's bottle (a built-in bottle chosen in the shop)", () => {
  it('uses the built-in bottle the product names, the same as in the standalone app', () => {
    const config = parse({ bottleId: 'schlegel-750' });
    expect(config.bottle).toEqual(bottleShape('schlegel-750'));
    expect(config.warnings).toEqual([]);
  });

  it('ignores spaces around the name', () => {
    expect(parse({ bottleId: '  champagne-750 ' }).bottle?.id).toBe('champagne-750');
  });

  it('uses the standard bottle, with a warning, when the product has none', () => {
    for (const bottleId of [undefined, '', '  ']) {
      const config = parse({ bottleId });
      expect(config.bottle, String(bottleId)).toBeNull();
      expect(config.warnings.join('\n'), String(bottleId)).toContain('no bottle');
    }
  });

  it('uses the standard bottle when the name is unknown, and lists the valid names', () => {
    const config = parse({ bottleId: 'Schlegel' });
    expect(config.bottle).toBeNull();
    const warning = config.warnings.join('\n');
    expect(warning).toContain('"Schlegel"');
    for (const bottle of BOTTLES) expect(warning).toContain(bottle.id);
  });
});

describe("parseEmbedConfig: the bottle's colours (set in the shop's Bottle entry)", () => {
  const schlegel = bottleShape('schlegel-750');

  it("uses the shop's glass and capsule colours on the built-in shape", () => {
    const config = parse({
      bottleId: 'schlegel-750',
      glassColor: '#1F3A24',
      capsuleColor: '#c8a13a',
    });
    expect(config.bottle?.glassColor).toBe('#1f3a24');
    expect(config.bottle?.capsuleColor).toBe('#c8a13a');
    expect(config.bottle?.profile).toEqual(schlegel.profile);
    expect(config.warnings).toEqual([]);
  });

  it('keeps the built-in colour for a colour that is not set, without a warning', () => {
    for (const glassColor of [undefined, '', '  ']) {
      const config = parse({ bottleId: 'schlegel-750', glassColor, capsuleColor: '#c8a13a' });
      expect(config.bottle?.glassColor).toBe(schlegel.glassColor);
      expect(config.bottle?.capsuleColor).toBe('#c8a13a');
      expect(config.warnings).toEqual([]);
    }
  });

  it('keeps the built-in colour for an invalid one, and says which', () => {
    const config = parse({
      bottleId: 'schlegel-750',
      glassColor: 'green',
      capsuleColor: 'url(x)',
    });
    expect(config.bottle?.glassColor).toBe(schlegel.glassColor);
    expect(config.bottle?.capsuleColor).toBe(schlegel.capsuleColor);
    const warning = config.warnings.join('\n');
    expect(warning).toContain('glass colour');
    expect(warning).toContain('capsule colour');
  });

  it('does not change the built-in bottle itself', () => {
    parse({ bottleId: 'schlegel-750', glassColor: '#000000' });
    expect(bottleShape('schlegel-750').glassColor).toBe(schlegel.glassColor);
  });
});

describe("parseEmbedConfig: the collar label (switched on in the shop's Bottle entry)", () => {
  it('is offered only when the Bottle entry says so', () => {
    expect(parse({ bottleId: 'champagne-750', collar: 'true' }).collarAllowed).toBe(true);
    for (const collar of [undefined, '', 'false', 'yes', 'TRUE ']) {
      expect(parse({ bottleId: 'champagne-750', collar }).collarAllowed, String(collar)).toBe(
        false,
      );
    }
  });

  it('is not offered without a valid bottle (the standard bottle is a fallback)', () => {
    expect(parse({ bottleId: 'unknown', collar: 'true' }).collarAllowed).toBe(false);
  });
});

describe("parseEmbedConfig: the collar's height (the shop's Bottle entry)", () => {
  const champagne = bottleShape('champagne-750');

  it("uses the shop's height on the built-in position", () => {
    const config = parse({ bottleId: 'champagne-750', collarHeight: '30' });
    expect(config.bottle?.collar).toEqual({ heightMm: 30 });
    expect(config.bottle?.profile).toEqual(champagne.profile);
    expect(config.warnings).toEqual([]);
    expect(parse({ bottleId: 'champagne-750', collarHeight: '17.5' }).bottle?.collar).toEqual({
      heightMm: 17.5,
    });
  });

  it('keeps the built-in height without a value, without a warning', () => {
    for (const collarHeight of [undefined, '', '  ']) {
      const config = parse({ bottleId: 'champagne-750', collarHeight });
      expect(config.bottle?.collar).toEqual(champagne.collar);
      expect(config.warnings).toEqual([]);
    }
  });

  it('keeps the built-in height for a value that is not a height, and says so', () => {
    for (const collarHeight of ['abc', '0', '-5', '5']) {
      const config = parse({ bottleId: 'champagne-750', collarHeight });
      expect(config.bottle?.collar, collarHeight).toEqual(champagne.collar);
      expect(config.warnings.join('\n'), collarHeight).toContain('collar height');
    }
  });

  it('keeps the built-in height when the collar would not lie flat, and names the most that fits', () => {
    // Schlegel takes at most about 34 mm.
    const schlegel = bottleShape('schlegel-750');
    const config = parse({ bottleId: 'schlegel-750', collarHeight: '45' });
    expect(config.bottle?.collar).toEqual(schlegel.collar);
    const warning = config.warnings.join('\n');
    expect(warning).toContain('collar height');
    expect(warning).toContain(String(Math.floor(maxCollarHeightMm(schlegel) * 10) / 10));
  });
});

describe("parseEmbedConfig: the label size (the shop's Bottle entry)", () => {
  it("uses the bottle's label size", () => {
    const config = parse({ bottleId: 'champagne-750', labelWidth: '100', labelHeight: '95.5' });
    expect(config.labelSize).toEqual({ widthMm: 100, heightMm: 95.5 });
    expect(config.warnings).toEqual([]);
  });

  it('uses the standard size, with a warning, when it is missing', () => {
    const config = parse({
      bottleId: 'champagne-750',
      labelWidth: undefined,
      labelHeight: undefined,
    });
    expect(config.labelSize).toEqual({ widthMm: LABEL_WIDTH_MM, heightMm: LABEL_HEIGHT_MM });
    expect(config.warnings.join('\n')).toContain('label size');
  });

  it('uses the standard size, and says why, when it is incomplete or out of range', () => {
    for (const [labelWidth, labelHeight] of [
      ['100', ''],
      ['abc', '100'],
      ['10', '100'],
      ['100', '500'],
    ]) {
      const config = parse({ bottleId: 'champagne-750', labelWidth, labelHeight });
      expect(config.labelSize, `${String(labelWidth)} × ${String(labelHeight)}`).toEqual({
        widthMm: LABEL_WIDTH_MM,
        heightMm: LABEL_HEIGHT_MM,
      });
      expect(config.warnings.join('\n')).toContain('label size');
    }
  });
});

describe("parseEmbedConfig: the full cover's size (the shop's Bottle entry)", () => {
  const sizes = {
    fullCoverWidth: '247',
    fullCoverHeight: '110.0',
    fullCoverPanelWidth: ' 127 ',
    // A product with all its mandatory details (its own tests below).
    wineInfoJson: JSON.stringify(exampleWineInfo),
  };
  const parseCover = (change: Partial<Parameters<typeof parse>[0]> = {}) =>
    parse({ bottleId: 'schlegel-750', ...sizes, ...change });

  it("reads the whole label's size and works out the design area from the bottle", () => {
    const config = parseCover();
    expect(config.fullCover).toMatchObject({
      widthMm: 247,
      heightMm: 110,
      panelWidthMm: 127,
      designArea: { widthMm: 120, heightMm: 110 },
    });
    expect(config.warnings).toEqual([]);
    // The normal label keeps its own size.
    expect(config.labelSize).toEqual({ widthMm: 90, heightMm: 120 });
  });

  it('offers none, without a warning, when the shop has not set it', () => {
    expect(parse({ bottleId: 'schlegel-750' }).fullCover).toBeNull();
    const config = parseCover({
      fullCoverWidth: '',
      fullCoverHeight: ' ',
      fullCoverPanelWidth: undefined,
    });
    expect(config.fullCover).toBeNull();
    expect(config.warnings).toEqual([]);
  });

  it('offers none when a field is missing, and names it', () => {
    for (const [field, key] of [
      ['fullCoverWidth', 'full_cover_width_mm'],
      ['fullCoverHeight', 'full_cover_height_mm'],
      ['fullCoverPanelWidth', 'full_cover_panel_width_mm'],
    ] as const) {
      const config = parseCover({ [field]: '' });
      expect(config.fullCover, field).toBeNull();
      expect(config.warnings, field).toHaveLength(1);
      expect(config.warnings[0], field).toContain('No full cover');
      expect(config.warnings[0], field).toContain(key);
    }
  });

  it('offers none when a size does not fit the bottle, and says why', () => {
    for (const [change, reason] of [
      [{ fullCoverWidth: 'abc' }, '30 to 300 mm'],
      [{ fullCoverHeight: '130' }, 'straight body'],
      // A Schlegel's label around the wider Champagne bottle.
      [{ bottleId: 'champagne-750', fullCoverHeight: '100' }, 'overlap'],
    ] as const) {
      const config = parseCover(change);
      expect(config.fullCover, reason).toBeNull();
      expect(config.warnings.join('\n'), reason).toContain(reason);
    }
  });

  it('is not offered without a valid bottle (the standard bottle is a fallback)', () => {
    const config = parseCover({ bottleId: 'unknown' });
    expect(config.fullCover).toBeNull();
    expect(config.warnings).toHaveLength(1);
  });
});

describe("parseEmbedConfig: the full cover's wine details (product metafields wine_info.*)", () => {
  const parseWine = (
    wineInfoJson: string | null | undefined,
    change: Partial<Parameters<typeof parse>[0]> = {},
  ) =>
    parse({
      bottleId: 'schlegel-750',
      fullCoverWidth: '247',
      fullCoverHeight: '110',
      fullCoverPanelWidth: '127',
      wineInfoJson,
      ...change,
    });
  const example = JSON.stringify(exampleWineInfo);

  it("offers the full cover with the product's details, in German by default", () => {
    for (const labelLanguage of [undefined, '', 'de', ' DE ']) {
      const config = parseWine(example, { labelLanguage });
      expect(config.fullCover?.wine.wineName).toBe('Riesling Kabinett 2025');
      expect(config.fullCover?.labelLanguage).toBe('de');
      expect(config.warnings).toEqual([]);
    }
  });

  it('does not offer it when details are missing, and names each field', () => {
    const config = parseWine(
      JSON.stringify({ ...exampleWineInfo, allergens: null, bottler: '', nutrition: 'Salz: 0 g' }),
    );
    expect(config.fullCover).toBeNull();
    expect(config.warnings).toHaveLength(1);
    expect(config.warnings[0]).toContain('No full cover for this product');
    for (const field of ['allergens', 'nutrition has no row "Fett"', 'bottler'])
      expect(config.warnings[0]).toContain(`wine_info.${field}`);
  });

  it('does not offer it without the details, or with broken data', () => {
    for (const json of [undefined, null, '', 'null', '{', '[]']) {
      const config = parseWine(json);
      expect(config.fullCover, String(json)).toBeNull();
      expect(config.warnings, String(json)).toHaveLength(1);
      expect(config.warnings[0]).toContain('No full cover for this product');
    }
  });

  it('does not offer it in a label language the app does not have, and lists those it has', () => {
    const config = parseWine(example, { labelLanguage: 'fr' });
    expect(config.fullCover).toBeNull();
    expect(config.warnings).toEqual([
      'No full cover for this product: the label language "fr" is not one of: de.',
    ]);
  });

  it('says nothing about the details when the bottle has no full cover', () => {
    const none = { fullCoverWidth: '', fullCoverHeight: '', fullCoverPanelWidth: '' };
    expect(parseWine(null, none).warnings).toEqual([]);
  });
});

describe("parseEmbedConfig: the bottle's full-cover templates (full_cover_templates)", () => {
  const classic = templateDesign('classic');
  const asCover = { ...classic, labelKind: 'fullCover', fullCover: { panelColor: '#1e3a2b' } };
  const parseCovers = (templates: unknown, change: Partial<Parameters<typeof parse>[0]> = {}) =>
    parse({
      bottleId: 'schlegel-750',
      fullCoverWidth: '247',
      fullCoverHeight: '110',
      fullCoverPanelWidth: '127',
      wineInfoJson: JSON.stringify(exampleWineInfo),
      fullCoverTemplatesJson: JSON.stringify(templates),
      ...change,
    });

  it("reads each, fitted to the design area, with its panel colour and the shop's name", () => {
    const config = parseCovers([{ id: 'green-cover', name: 'Green', design: asCover }]);
    expect(config.fullCoverTemplates).toHaveLength(1);
    const [template] = config.fullCoverTemplates;
    expect(template?.id).toBe('green-cover');
    expect(template?.name).toBe('Green');
    expect(template?.design.labelSize).toEqual({ widthMm: 120, heightMm: 110 });
    expect(template?.design.fullCover).toEqual({ panelColor: '#1e3a2b' });
    expect(config.warnings).toEqual([]);
  });

  it('leaves out a label (not a full cover), and says so', () => {
    const config = parseCovers([
      { id: 'green-cover', name: 'Green', design: asCover },
      { id: 'front', name: 'Front', design: classic },
    ]);
    expect(config.fullCoverTemplates.map((template) => template.id)).toEqual(['green-cover']);
    expect(config.warnings).toEqual([
      'The bottle\'s full-cover template "front" is not a valid design (NOT_A_FULL_COVER); left out.',
    ]);
  });

  it('has none when the product has no full cover', () => {
    const config = parseCovers([{ id: 'green-cover', name: 'Green', design: asCover }], {
      fullCoverWidth: '',
      fullCoverHeight: '',
      fullCoverPanelWidth: '',
    });
    expect(config.fullCover).toBeNull();
    expect(config.fullCoverTemplates).toEqual([]);
  });
});

describe("parseEmbedConfig: the shop's label templates (the Bottle entry's list)", () => {
  const classic = templateDesign('classic');
  const shopTemplate = (id: string, name: string, design: unknown = classic) => ({
    id,
    name,
    design,
  });
  const parseTemplates = (templates: unknown, size = { labelWidth: '90', labelHeight: '120' }) =>
    parse({ bottleId: 'champagne-750', ...size, templatesJson: JSON.stringify(templates) });

  it('reads each template with its name, as its own template id', () => {
    const config = parseTemplates([shopTemplate('gold-classic', 'Gold classic')]);
    expect(config.templates).toHaveLength(1);
    const [template] = config.templates;
    expect(template?.id).toBe('gold-classic');
    expect(template?.name).toBe('Gold classic');
    expect(template?.design.templateId).toBe('gold-classic');
    expect(template?.design.elements).toEqual(classic.elements);
    expect(config.warnings).toEqual([]);
  });

  it("has each template's occasion: the shop's choice, else the library's", () => {
    const fromLibrary = { ...classic, templateId: 'nussknacker' };
    const config = parseTemplates([
      { ...shopTemplate('a', 'A', fromLibrary), occasion: null },
      { ...shopTemplate('b', 'B', fromLibrary), occasion: 'wedding' },
      { ...shopTemplate('c', 'C'), occasion: 'Hochzeit' },
      shopTemplate('d', 'D'),
    ]);
    expect(config.templates.map((template) => template.occasion)).toEqual([
      'christmas',
      'wedding',
      'more',
      'more',
    ]);
    expect(config.warnings).toEqual([]);
  });

  it("fits a template to the bottle's label size", () => {
    const config = parseTemplates([shopTemplate('wide', 'Wide')], {
      labelWidth: '100',
      labelHeight: '80',
    });
    expect(config.templates[0]?.design.labelSize).toEqual({ widthMm: 100, heightMm: 80 });
  });

  it('opens a template saved in the older design format (version 1)', () => {
    const older: Partial<typeof classic> = structuredClone(classic);
    delete older.collar;
    const config = parseTemplates([shopTemplate('old', 'Old', { ...older, schemaVersion: 1 })]);
    expect(config.templates.map((template) => template.id)).toEqual(['old']);
  });

  it("leaves out a full-cover design in the label templates' list, and says so", () => {
    const fullCover = { ...classic, labelKind: 'fullCover', fullCover: { panelColor: '#7a2230' } };
    const config = parseTemplates([
      shopTemplate('good', 'Good'),
      shopTemplate('wrap', 'Wrap', fullCover),
    ]);
    expect(config.templates.map((template) => template.id)).toEqual(['good']);
    expect(config.warnings).toEqual([
      'The bottle\'s template "wrap" is not a valid design (FULL_COVER_NOT_OFFERED); left out.',
    ]);
  });

  it('skips a broken template and says which, keeping the others', () => {
    const config = parseTemplates([
      shopTemplate('good', 'Good'),
      shopTemplate('broken', 'Broken', { ...classic, elements: 'nope' }),
      { id: 'no name', design: classic },
    ]);
    expect(config.templates.map((template) => template.id)).toEqual(['good']);
    const warning = config.warnings.join('\n');
    expect(warning).toContain('broken');
    // What is wrong with each field, for whoever looks into the shop's data.
    expect(warning).toContain('id: invalid_format; name: expected string');
    expect(config.warnings).toHaveLength(2);
  });

  it('has none without the list, or with data that is not a list', () => {
    for (const templatesJson of [null, '', 'null', '[]']) {
      const config = parse({ bottleId: 'champagne-750', templatesJson });
      expect(config.templates, String(templatesJson)).toEqual([]);
      expect(config.warnings, String(templatesJson)).toEqual([]);
    }
    const wrong = parse({ bottleId: 'champagne-750', templatesJson: '{' });
    expect(wrong.templates).toEqual([]);
    expect(wrong.warnings.join('\n')).toContain('templates');
  });
});

describe("parseEmbedConfig: the bottle's collar templates (the Bottle entry's collar_templates)", () => {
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
  };
  const goldBand = {
    format: 'fonsultancy-wine-collar',
    schemaVersion: COLLAR_TEMPLATE_VERSION,
    background: '#f2ede4',
    seal: null,
    widthMm: 50,
    heightMm: 16,
    elements: [bar],
  };
  const parseCollar = (templates: unknown, collar = 'true') =>
    parse({
      bottleId: 'schlegel-750',
      collar,
      collarTemplatesJson: JSON.stringify(templates),
    });

  it('reads each with its name, its template (the handle as id) and its background colour', () => {
    const config = parseCollar([{ id: 'gold-band', name: 'Gold band', design: goldBand }]);
    expect(config.collarTemplates).toEqual([
      {
        name: 'Gold band',
        background: '#f2ede4',
        template: { id: 'gold-band', seal: null, widthMm: 50, heightMm: 16, elements: [bar] },
      },
    ]);
    expect(config.warnings).toEqual([]);
  });

  it('skips a broken one (a label template, a photo, no name) and says which', () => {
    const config = parseCollar([
      { id: 'good', name: 'Good', design: goldBand },
      { id: 'label', name: 'Label', design: templateDesign('classic') },
      {
        id: 'photo',
        name: 'Photo',
        design: {
          ...goldBand,
          elements: [{ ...bar, type: 'image', assetId: 'a', style: { fit: 'cover' } }],
        },
      },
      { id: 'nameless', design: goldBand },
    ]);
    expect(config.collarTemplates.map((each) => each.template.id)).toEqual(['good']);
    expect(config.warnings).toHaveLength(3);
    expect(config.warnings.join('\n')).toContain('"label"');
  });

  it('has none when the shop does not offer the collar label, or without the list', () => {
    expect(
      parseCollar([{ id: 'gold-band', name: 'Gold band', design: goldBand }], '').collarTemplates,
    ).toEqual([]);
    for (const collarTemplatesJson of [undefined, null, '', '[]']) {
      const config = parse({ bottleId: 'schlegel-750', collar: 'true', collarTemplatesJson });
      expect(config.collarTemplates).toEqual([]);
      expect(config.warnings).toEqual([]);
    }
    const wrong = parse({ bottleId: 'schlegel-750', collar: 'true', collarTemplatesJson: '{' });
    expect(wrong.warnings.join('\n')).toContain('collar templates');
  });
});

describe('parseEmbedConfig: the label variant (personalised label in the popup)', () => {
  // What the shop's block writes: the product's options and variants, and the block settings.
  const product = {
    options: ['Size', 'Label'],
    variants: [
      { id: 101, options: ['0.75 l', 'Original label'] },
      { id: 102, options: ['0.75 l', 'Personalised label'] },
      { id: 201, options: ['1.5 l', 'Original label'] },
      { id: 202, options: ['1.5 l', 'Personalised label'] },
    ],
  };
  const shop = {
    productJson: JSON.stringify(product),
    labelOption: 'Label',
    labelValue: 'Personalised label',
    originalValue: 'Original label',
  };

  it("reads the option, its two values and the product's variants", () => {
    const config = parse(shop);
    expect(config.labelOrder).toEqual({
      optionIndex: 1,
      personalisedValue: 'Personalised label',
      originalValue: 'Original label',
      variants: [
        { id: '101', options: ['0.75 l', 'Original label'] },
        { id: '102', options: ['0.75 l', 'Personalised label'] },
        { id: '201', options: ['1.5 l', 'Original label'] },
        { id: '202', options: ['1.5 l', 'Personalised label'] },
      ],
    });
    expect(config.warnings.filter((warning) => warning.includes('label'))).toEqual([]);
  });

  it('has no label variant without the settings, as in the standalone app', () => {
    const config = parse({});
    expect(config.labelOrder).toBeNull();
    expect(config.warnings.filter((warning) => warning.includes('label'))).toEqual([]);
  });

  it('has none, with a warning, when the data or a setting does not fit the product', () => {
    const wrong = [
      { productJson: null },
      { productJson: '{' },
      { productJson: JSON.stringify({ options: ['Label'], variants: 'many' }) },
      { productJson: JSON.stringify({ ...product, variants: [{ id: 'x', options: [] }] }) },
      { labelOption: undefined },
      { labelOption: 'Etikett' },
      { labelValue: 'Custom label' },
      { originalValue: '' },
      { originalValue: 'Personalised label' },
    ];
    for (const change of wrong) {
      const config = parse({ ...shop, ...change });
      expect(config.labelOrder, JSON.stringify(change)).toBeNull();
      expect(config.warnings.join('\n'), JSON.stringify(change)).toContain('label');
    }
  });
});

describe("parseEmbedConfig: the full cover as the label option's third value", () => {
  const product = {
    options: ['Label'],
    variants: [
      { id: 101, options: ['Original label'] },
      { id: 102, options: ['Personalised label'] },
      { id: 103, options: ['Full cover label'] },
    ],
  };
  const labelWarnings = (config: ReturnType<typeof parse>) =>
    config.warnings.filter((warning) => warning.includes('label'));
  const shop = {
    productJson: JSON.stringify(product),
    labelOption: 'Label',
    labelValue: 'Personalised label',
    originalValue: 'Original label',
  };

  it('reads its value when a variant has it', () => {
    const config = parse({ ...shop, fullCoverValue: 'Full cover label' });
    expect(config.labelOrder?.fullCoverValue).toBe('Full cover label');
    expect(config.labelOrder?.personalisedValue).toBe('Personalised label');
    expect(labelWarnings(config)).toEqual([]);
  });

  it('has none without the setting, and nothing to warn about', () => {
    const config = parse(shop);
    expect(config.labelOrder?.fullCoverValue).toBeUndefined();
    expect(labelWarnings(config)).toEqual([]);
  });

  it('has none, with a warning, when no variant has it or it is one of the other two', () => {
    for (const fullCoverValue of ['Rundum', 'Original label', 'Personalised label']) {
      const config = parse({ ...shop, fullCoverValue });
      expect(config.labelOrder?.personalisedValue, fullCoverValue).toBe('Personalised label');
      expect(config.labelOrder?.fullCoverValue, fullCoverValue).toBeUndefined();
      expect(labelWarnings(config), fullCoverValue).toEqual([
        `No full-cover label: the value "${fullCoverValue}" is not a value of its own of the option "Label".`,
      ]);
    }
  });
});

describe("parseEmbedConfig: the shop's own graphics", () => {
  it('reads them from the JSON script, with their handle, name, file and colour mode', () => {
    const config = parse({
      graphicsJson: JSON.stringify([
        {
          handle: 'logo',
          name: 'Our logo',
          url: 'https://cdn.shopify.com/s/files/1/logo.svg',
          one_colour: true,
        },
        {
          handle: 'flag',
          name: 'Flag',
          url: '//shop.example/cdn/shop/files/flag.svg',
          one_colour: false,
        },
      ]),
    });
    expect(config.graphics).toEqual([
      {
        handle: 'logo',
        name: 'Our logo',
        url: 'https://cdn.shopify.com/s/files/1/logo.svg',
        oneColour: true,
      },
      {
        handle: 'flag',
        name: 'Flag',
        url: '//shop.example/cdn/shop/files/flag.svg',
        oneColour: false,
      },
    ]);
    expect(config.warnings.filter((warning) => warning.includes('graphic'))).toEqual([]);
  });

  it('leaves out broken entries with a warning, and has none without the script', () => {
    const config = parse({
      graphicsJson: JSON.stringify([
        { handle: 'x', name: '', url: 'https://cdn.shopify.com/x.svg' },
        7,
      ]),
    });
    expect(config.graphics).toEqual([]);
    expect(config.warnings.filter((warning) => warning.includes('graphic'))).toHaveLength(2);
    expect(parse({}).graphics).toEqual([]);
    expect(parse({ graphicsJson: '{' }).warnings.join(' ')).toContain('graphics');
  });
});

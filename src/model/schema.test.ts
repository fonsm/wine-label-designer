import { describe, expect, it } from 'vitest';
import { LABEL_HEIGHT_MM, LABEL_WIDTH_MM } from '../print/geometry';
import {
  CURRENT_SCHEMA_VERSION,
  DESIGN_FILE_FORMAT,
  MAX_EXTRUDE_DEPTH_MM,
  MAX_OUTLINE_MM,
  MAX_SHADOW_OFFSET_MM,
  createEmptyDesign,
  collarDesignSchema,
  collarTemplateSchema,
  designSchema,
  labelKindOf,
  type Design,
} from './schema';
import {
  JPEG_DATA_URL,
  PNG_DATA_URL,
  SVG_DATA_URL,
  fullCoverDesign,
  sampleDesign,
} from './testing/fixtures';

function issuesOf(value: unknown): string[] {
  const result = designSchema.safeParse(value);
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
}

const withElement = (patch: Record<string, unknown>, index = 2): unknown => {
  const design = sampleDesign();
  return {
    ...design,
    elements: design.elements.map((element, i) =>
      i === index ? { ...element, ...patch } : element,
    ),
  };
};

describe('createEmptyDesign', () => {
  it('creates a valid design with the label size from the print geometry', () => {
    const design = createEmptyDesign();
    expect(designSchema.parse(design)).toEqual(design);
    expect(design).toMatchObject({
      format: DESIGN_FILE_FORMAT,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      labelSize: { widthMm: LABEL_WIDTH_MM, heightMm: LABEL_HEIGHT_MM },
      elements: [],
      assets: {},
      collar: { enabled: false, text: '', background: '#ffffff' },
    });
  });
});

describe('designSchema: the collar label', () => {
  const withCollar = (collar: unknown) => ({ ...createEmptyDesign(), collar });

  it('accepts a collar switched on, with a text and a background colour', () => {
    const design = withCollar({ enabled: true, text: 'Weingut Sonnenhang', background: '#1d1a2b' });
    expect(designSchema.safeParse(design).success).toBe(true);
  });

  it.each([
    ['a missing collar', { ...createEmptyDesign(), collar: undefined }],
    [
      'a text over 120 characters',
      withCollar({ enabled: true, text: 'x'.repeat(121), background: '#ffffff' }),
    ],
    [
      'a background that is not #rrggbb',
      withCollar({ enabled: true, text: '', background: 'red' }),
    ],
    ['a see-through background', withCollar({ enabled: true, text: '', background: '#ffffff80' })],
    ['an unknown field', withCollar({ enabled: true, text: '', background: '#ffffff', font: 'x' })],
  ])('rejects %s', (_, design) => {
    expect(designSchema.safeParse(design).success).toBe(false);
  });
});

describe('designSchema', () => {
  it('accepts a design with text, image and shape elements', () => {
    expect(issuesOf(sampleDesign())).toEqual([]);
  });

  it('keeps the element order', () => {
    const parsed = designSchema.parse(sampleDesign());
    expect(parsed.elements.map((element) => element.id)).toEqual(['bg', 'frame', 'title', 'logo']);
  });

  it.each([
    [-0.2, true],
    [0, true],
    [0.35, true],
    [1, true],
    [-0.21, false],
    [1.01, false],
  ])('letter spacing %s em: accepted %s', (letterSpacingEm, ok) => {
    const design = sampleDesign();
    const elements = design.elements.map((element) =>
      element.type === 'text'
        ? { ...element, style: { ...element.style, letterSpacingEm } }
        : element,
    );
    expect(designSchema.safeParse({ ...design, elements }).success).toBe(ok);
  });

  it.each([
    [-360, true],
    [0, true],
    [135, true],
    [360, true],
    [-361, false],
    [360.5, false],
  ])('curve %s°: accepted %s', (curveDeg, ok) => {
    const design = sampleDesign();
    const elements = design.elements.map((element) =>
      element.type === 'text' ? { ...element, style: { ...element.style, curveDeg } } : element,
    );
    expect(designSchema.safeParse({ ...design, elements }).success).toBe(ok);
  });

  it('keeps HTML-like text unchanged as plain data', () => {
    const parsed = designSchema.parse(sampleDesign());
    const title = parsed.elements.find((element) => element.id === 'title');
    expect(title?.type === 'text' && title.text).toContain('<script>alert(1)</script>');
  });

  it('missing fields: reports the path of each missing field', () => {
    const noTemplate: Partial<Design> = sampleDesign();
    delete noTemplate.templateId;
    expect(issuesOf(noTemplate)).toEqual(['templateId']);

    const design = sampleDesign();
    const noWidth: Record<string, unknown> = { ...design.elements[0] };
    delete noWidth.width;
    expect(issuesOf({ ...design, elements: [noWidth, ...design.elements.slice(1)] })).toEqual([
      'elements.0.width',
    ]);
  });

  it('rejects unknown element types and unknown fields', () => {
    expect(issuesOf(withElement({ type: 'video' }))).toContain('elements.2.type');
    expect(issuesOf({ ...sampleDesign(), extra: true })).toEqual(['']);
    expect(issuesOf(withElement({ onclick: 'x' }))).toEqual(['elements.2']);
  });

  it('rejects invalid numbers', () => {
    expect(issuesOf(withElement({ width: 0 }))).toEqual(['elements.2.width']);
    expect(issuesOf(withElement({ height: -1 }))).toEqual(['elements.2.height']);
    expect(issuesOf(withElement({ x: Number.NaN }))).toEqual(['elements.2.x']);
    expect(issuesOf(withElement({ y: 1e9 }))).toEqual(['elements.2.y']);
    expect(issuesOf(withElement({ rotation: 360 }))).toEqual(['elements.2.rotation']);
    expect(issuesOf(withElement({ opacity: 1.5 }))).toEqual(['elements.2.opacity']);
  });

  it('rejects invalid colours', () => {
    const design = sampleDesign();
    const title = design.elements[2];
    if (title?.type !== 'text') throw new Error('fixture changed');
    expect(issuesOf(withElement({ style: { ...title.style, color: 'red' } }))).toEqual([
      'elements.2.style.color',
    ]);
  });

  it('rejects duplicate element ids', () => {
    expect(issuesOf(withElement({ id: 'bg' }))).toEqual(['elements.2.id']);
  });

  it('rejects image elements that reference a missing asset', () => {
    expect(issuesOf(withElement({ assetId: 'nope' }, 0))).toEqual(['elements.0.assetId']);
  });

  describe('photo spots (version 11)', () => {
    const logo = 3;
    const photo = (patch: Record<string, unknown>) => withElement(patch, logo);

    it('accepts an empty photo spot: a photo element without a picture, for the buyer', () => {
      expect(issuesOf(photo({ assetId: null, style: { fit: 'cover' } }))).toEqual([]);
    });

    it("accepts a photo's outline: rectangle, rounded, ellipse or arch, and none (as before)", () => {
      for (const clip of ['rect', 'rounded', 'ellipse', 'arch']) {
        expect(issuesOf(photo({ style: { fit: 'cover', clip } }))).toEqual([]);
        expect(issuesOf(photo({ assetId: null, style: { fit: 'cover', clip } }))).toEqual([]);
      }
      expect(issuesOf(sampleDesign())).toEqual([]);
      expect(issuesOf(photo({ style: { fit: 'cover', clip: 'star' } }))).toEqual([
        `elements.${String(logo)}.style.clip`,
      ]);
    });

    it('a photo is never left without its asset id field', () => {
      const design = sampleDesign();
      const noAsset: Record<string, unknown> = { ...design.elements[logo] };
      delete noAsset.assetId;
      const elements = design.elements.map((element, i) => (i === logo ? noAsset : element));
      expect(issuesOf({ ...design, elements })).toEqual([`elements.${String(logo)}.assetId`]);
    });
  });

  it('accepts PNG and JPEG data URLs whose content matches the declared type', () => {
    expect(
      issuesOf({ ...sampleDesign(), assets: { 'img-1': { dataUrl: JPEG_DATA_URL } } }),
    ).toEqual([]);
  });

  it('rejects SVG, other URLs and data URLs whose content does not match', () => {
    const asset = (dataUrl: string) =>
      issuesOf({ ...sampleDesign(), assets: { 'img-1': { dataUrl } } });
    expect(asset(SVG_DATA_URL)).toEqual(['assets.img-1.dataUrl']);
    expect(asset('https://example.com/a.png')).toEqual(['assets.img-1.dataUrl']);
    expect(asset(PNG_DATA_URL.replace('image/png', 'image/jpeg'))).toEqual([
      'assets.img-1.dataUrl',
    ]);
    expect(asset('data:image/png;base64,not base64!')).toEqual(['assets.img-1.dataUrl']);
  });

  it('rejects asset ids that could pollute object prototypes', () => {
    const json = `{"__proto__": {"dataUrl": "${PNG_DATA_URL}"}}`;
    const assets: unknown = JSON.parse(json);
    expect(issuesOf({ ...sampleDesign(), assets })).not.toEqual([]);
  });

  it('rejects template and bottle ids that are not simple slugs', () => {
    expect(issuesOf({ ...sampleDesign(), templateId: '<b>x</b>' })).toEqual(['templateId']);
    expect(issuesOf({ ...sampleDesign(), bottleId: '' })).toEqual(['bottleId']);
  });

  it('accepts a design ID (version 9) as a UUID, and a design without one', () => {
    const designId = '49fdd80d-1e56-4a58-8e62-1ddf478fa3d1';
    expect(issuesOf({ ...sampleDesign(), designId })).toEqual([]);
    expect(issuesOf(sampleDesign())).toEqual([]);
    expect(issuesOf({ ...sampleDesign(), designId: 'my design' })).toEqual(['designId']);
    expect(issuesOf({ ...sampleDesign(), designId: '' })).toEqual(['designId']);
  });

  it('accepts a vertical alignment for a text (version 10), and a text without one (top)', () => {
    const design = sampleDesign();
    const index = design.elements.findIndex((element) => element.type === 'text');
    const withAlign = (verticalAlign: unknown) => ({
      ...design,
      elements: design.elements.map((element, i) =>
        i === index && element.type === 'text'
          ? { ...element, style: { ...element.style, verticalAlign } }
          : element,
      ),
    });
    for (const value of ['top', 'middle', 'bottom']) expect(issuesOf(withAlign(value))).toEqual([]);
    expect(issuesOf(design)).toEqual([]);
    expect(issuesOf(withAlign('center'))).toEqual([
      `elements.${String(index)}.style.verticalAlign`,
    ]);
  });

  describe('text effects (version 11): an outline, a shadow and a 3D block, in mm', () => {
    const design = sampleDesign();
    const index = design.elements.findIndex((element) => element.type === 'text');
    const withEffects = (effects: Record<string, unknown>) => ({
      ...design,
      elements: design.elements.map((element, i) =>
        i === index && element.type === 'text'
          ? { ...element, style: { ...element.style, ...effects } }
          : element,
      ),
    });
    const path = (key: string) => `elements.${String(index)}.style.${key}`;

    it('accepts each effect, all three together, and a text without any (as before)', () => {
      const outline = { color: '#ffffff', widthMm: 0.4 };
      const shadow = { color: '#00000066', offsetXMm: 0.6, offsetYMm: -0.6, blurMm: 0.8 };
      const extrude = { color: '#5c2a2a', depthMm: 1.5, angleDeg: 45 };
      expect(issuesOf(withEffects({ outline }))).toEqual([]);
      expect(issuesOf(withEffects({ shadow }))).toEqual([]);
      expect(issuesOf(withEffects({ extrude }))).toEqual([]);
      expect(issuesOf(withEffects({ outline, shadow, extrude }))).toEqual([]);
      expect(issuesOf(design)).toEqual([]);
      // A hard shadow: no blur.
      expect(issuesOf(withEffects({ shadow: { ...shadow, blurMm: 0 } }))).toEqual([]);
    });

    it('rejects sizes outside the limits, bad colours and unknown fields', () => {
      expect(issuesOf(withEffects({ outline: { color: '#ffffff', widthMm: 0 } }))).toEqual([
        path('outline.widthMm'),
      ]);
      expect(
        issuesOf(withEffects({ outline: { color: '#ffffff', widthMm: MAX_OUTLINE_MM + 0.1 } })),
      ).toEqual([path('outline.widthMm')]);
      expect(
        issuesOf(
          withEffects({
            shadow: {
              color: '#000000',
              offsetXMm: MAX_SHADOW_OFFSET_MM + 1,
              offsetYMm: 0,
              blurMm: -1,
            },
          }),
        ),
      ).toEqual([path('shadow.offsetXMm'), path('shadow.blurMm')]);
      expect(
        issuesOf(
          withEffects({
            extrude: { color: '#000000', depthMm: MAX_EXTRUDE_DEPTH_MM + 1, angleDeg: 360 },
          }),
        ),
      ).toEqual([path('extrude.depthMm'), path('extrude.angleDeg')]);
      expect(issuesOf(withEffects({ outline: { color: 'white', widthMm: 1 } }))).toEqual([
        path('outline.color'),
      ]);
      expect(
        issuesOf(withEffects({ outline: { color: '#ffffff', widthMm: 1, glow: true } })),
      ).toEqual([path('outline')]);
    });

    it('a collar template has no text effects: its own format stays as it is', () => {
      const text = {
        id: 't',
        type: 'text',
        x: 0,
        y: 0,
        width: 40,
        height: 8,
        rotation: 0,
        opacity: 1,
        text: 'Cheers',
        style: {
          fontFamily: 'Jost',
          fontSizePt: 10,
          fontWeight: 'normal',
          fontStyle: 'normal',
          color: '#000000',
          align: 'center',
          lineHeight: 1.2,
          letterSpacingEm: 0,
          curveDeg: 0,
        },
      };
      const template = { id: 'band', seal: null, widthMm: 100, heightMm: 40, elements: [text] };
      expect(collarTemplateSchema.safeParse(template).success).toBe(true);
      const outlined = {
        ...template,
        elements: [
          { ...text, style: { ...text.style, outline: { color: '#ffffff', widthMm: 1 } } },
        ],
      };
      expect(collarTemplateSchema.safeParse(outlined).success).toBe(false);
    });
  });

  it('accepts label sizes from 30 to 300 mm only', () => {
    const size = (widthMm: number, heightMm: number) =>
      issuesOf({ ...sampleDesign(), labelSize: { widthMm, heightMm } });
    expect(size(100, 140)).toEqual([]);
    expect(size(29, 140)).toEqual(['labelSize.widthMm']);
    expect(size(100, 301)).toEqual(['labelSize.heightMm']);
  });
});

describe('graphic elements (from the built-in library)', () => {
  const graphic = (patch: Record<string, unknown> = {}) => ({
    id: 'g1',
    type: 'graphic',
    x: 10,
    y: 10,
    width: 30,
    height: 20,
    rotation: 0,
    opacity: 1,
    graphicId: 'grapes',
    style: { color: '#6b1d2f', fit: 'contain' },
    ...patch,
  });
  const withGraphic = (element: unknown) => ({ ...sampleDesign(), elements: [element] });

  it('accepts a graphic by its library id, with a colour or its own colours', () => {
    expect(designSchema.safeParse(withGraphic(graphic())).success).toBe(true);
    const own = graphic({ style: { color: null, fit: 'stretch' } });
    expect(designSchema.safeParse(withGraphic(own)).success).toBe(true);
  });

  it.each([
    ['an id that is not a simple name', graphic({ graphicId: '../x.svg' })],
    ['SVG content instead of an id', graphic({ svg: '<svg/>' })],
    ['an unknown fit', graphic({ style: { color: null, fit: 'cover' } })],
    ['a colour that is not #rrggbb', graphic({ style: { color: 'red', fit: 'contain' } })],
  ])('rejects %s', (_, element) => {
    expect(designSchema.safeParse(withGraphic(element)).success).toBe(false);
  });
});

describe('collar templates (version 6)', () => {
  const text = (patch: Record<string, unknown> = {}) => ({
    id: 'name',
    type: 'text',
    x: 2,
    y: 2,
    width: 40,
    height: 8,
    rotation: 0,
    opacity: 1,
    text: 'Weingut Sonnenhang',
    style: {
      fontFamily: 'Cinzel',
      fontSizePt: 9,
      fontWeight: 'normal',
      fontStyle: 'normal',
      color: '#1a1a1a',
      align: 'center',
      lineHeight: 1.1,
      letterSpacingEm: 0.1,
      curveDeg: 0,
    },
    ...patch,
  });
  const withTemplate = (template: Record<string, unknown>) => ({
    ...sampleDesign(),
    collar: { enabled: true, text: '', background: '#f2ede4', template },
  });
  const template = (patch: Record<string, unknown> = {}) => ({
    id: 'gold-seal',
    seal: null,
    widthMm: 50,
    heightMm: 18,
    elements: [text()],
    ...patch,
  });

  /** A seal (version 8): its photo spot (its place and size come from the bottle). */
  const seal = (patch: Record<string, unknown> = {}) => ({ photo: false, ...patch });

  it('accepts a collar with a chosen template: its id, size, seal and elements', () => {
    expect(issuesOf(withTemplate(template()))).toEqual([]);
    expect(issuesOf(withTemplate(template({ seal: seal() })))).toEqual([]);
    expect(issuesOf(withTemplate(template({ seal: seal({ photo: true }) })))).toEqual([]);
  });

  it("accepts the shopper's photo in a seal with a photo spot, as one of the design's images", () => {
    const design = withTemplate(template({ seal: seal({ photo: true }) }));
    const [assetId] = Object.keys(design.assets);
    expect(issuesOf({ ...design, collar: { ...design.collar, sealPhoto: assetId } })).toEqual([]);
  });

  it.each([
    ['an unknown image', { photo: true }, 'nope'],
    ['a seal without a photo spot', { photo: false }, null],
  ])('refuses the seal photo: %s', (_, sealPatch, photo) => {
    const design = withTemplate(template({ seal: seal(sealPatch) }));
    const sealPhoto = photo ?? Object.keys(design.assets)[0];
    expect(issuesOf({ ...design, collar: { ...design.collar, sealPhoto } }).length).toBeGreaterThan(
      0,
    );
  });

  it('refuses a seal photo without a seal', () => {
    const design = withTemplate(template());
    const [assetId] = Object.keys(design.assets);
    expect(
      issuesOf({ ...design, collar: { ...design.collar, sealPhoto: assetId } }).length,
    ).toBeGreaterThan(0);
  });

  it.each([
    [
      'a photo (only the seal may get one, later)',
      { elements: [{ ...text(), type: 'image', assetId: 'logo', style: { fit: 'contain' } }] },
    ],
    ['a text over 120 characters', { elements: [text({ text: 'x'.repeat(121) })] }],
    ['an id that is not a simple name', { id: 'Gold Seal!' }],
    ['no size', { widthMm: 0 }],
    ['the same element id twice', { elements: [text(), text()] }],
    ['a seal with its own design (version 7)', { seal: seal({ diameterMm: 36, elements: [] }) }],
    ['the seal as yes/no (version 6)', { seal: true }],
  ])('refuses %s', (_, patch) => {
    expect(issuesOf(withTemplate(template(patch))).length).toBeGreaterThan(0);
  });
});

describe('collarDesignSchema (editing a collar template on its front area)', () => {
  it('accepts the small front area that a label may not have', () => {
    const area = { ...sampleDesign(), labelSize: { widthMm: 50, heightMm: 16 } };
    expect(designSchema.safeParse(area).success).toBe(false);
    expect(collarDesignSchema.safeParse(area).success).toBe(true);
  });

  it('checks everything else like a design', () => {
    expect(collarDesignSchema.safeParse({ ...sampleDesign(), extra: true }).success).toBe(false);
  });
});

describe('designSchema: the label kind (version 12, the full cover)', () => {
  it('is a label without labelKind: every design saved before, and every label since', () => {
    const design = sampleDesign();
    expect(designSchema.safeParse(design).success).toBe(true);
    expect(labelKindOf(design)).toBe('label');
    expect(labelKindOf({ ...design, labelKind: 'label' })).toBe('label');
  });

  it("is a full cover with its panel's colour, never the panel's content", () => {
    const design = fullCoverDesign('#7A2230');
    expect(designSchema.safeParse(design).success).toBe(true);
    expect(labelKindOf(design)).toBe('fullCover');
  });

  it.each([
    ['a full cover without its panel colour', { ...sampleDesign(), labelKind: 'fullCover' }],
    ['a label with a panel colour', { ...fullCoverDesign(), labelKind: 'label' }],
    ['a panel colour without the kind', { ...fullCoverDesign(), labelKind: undefined }],
    ['a panel colour that is not #rrggbb', fullCoverDesign('red')],
    ['an unknown kind', { ...sampleDesign(), labelKind: 'wrap' }],
    [
      "the panel's content",
      { ...fullCoverDesign(), fullCover: { panelColor: '#7a2230', wine: { name: 'Riesling' } } },
    ],
  ])('refuses %s', (_title, design) => {
    expect(designSchema.safeParse(design).success).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import type { Design } from '../model/schema';
import { checkCandidate, similarity, textBackground } from './check';
import { sampleCandidate, sampleDesign, sampleFrame, sampleGraphic, sampleText } from './testing';

const codes = (issues: { code: string }[]) => issues.map((issue) => issue.code);

/** The sample design with its vintage text replaced. */
const withVintage = (vintage: ReturnType<typeof sampleText>) =>
  sampleDesign([sampleFrame, sampleText('estate'), sampleText('wine', { y: 45 }), vintage]);

describe('checkCandidate', () => {
  it('reads a candidate saved in an older design version, as "Open design" does', () => {
    expect(
      checkCandidate(
        { ...sampleDesign(), schemaVersion: 11 } as unknown as Design,
        sampleCandidate(),
        [],
      ),
    ).toEqual([]);
  });

  it('passes a well-made candidate', () => {
    expect(checkCandidate(sampleDesign(), sampleCandidate(), [])).toEqual([]);
  });

  it('refuses a design that does not match the design schema', () => {
    const broken = { ...sampleDesign(), elements: 'none' } as unknown as Design;
    expect(codes(checkCandidate(broken, sampleCandidate(), []))).toContain('schema');
  });

  it('requires the standard label size', () => {
    const wide = { ...sampleDesign(), labelSize: { widthMm: 100, heightMm: 120 } };
    expect(codes(checkCandidate(wide, sampleCandidate(), []))).toContain('label-size');
  });

  describe("the label size it is made for (a bottle's, in a shop)", () => {
    const small = {
      ...sampleDesign([
        { ...sampleFrame, width: 50, height: 70 },
        sampleText('estate', { x: 5, y: 10, width: 50 }),
        sampleText('wine', { x: 5, y: 30, width: 50 }),
        sampleText('vintage', { x: 5, y: 60, width: 50 }),
      ]),
      labelSize: { widthMm: 60, heightMm: 80 },
    };
    const size = { widthMm: 60, heightMm: 80 };

    it('accepts a design of exactly that size', () => {
      expect(checkCandidate(small, sampleCandidate(), [], { labelSize: size })).toEqual([]);
    });

    it('refuses another size, also the standard one, naming the size asked for', () => {
      const issues = checkCandidate(sampleDesign(), sampleCandidate(), [], { labelSize: size });
      expect(issues).toContainEqual({
        code: 'label-size',
        message: 'Label is 90 × 120 mm, not 60 × 80 mm',
      });
      expect(codes(checkCandidate(small, sampleCandidate(), []))).toContain('label-size');
    });

    it('keeps text inside the safe margin of that size', () => {
      const wide = sampleText('vintage', { x: 5, y: 60, width: 60 });
      const elements = [...small.elements.slice(0, 3), wide];
      expect(
        codes(checkCandidate({ ...small, elements }, sampleCandidate(), [], { labelSize: size })),
      ).toContain('bounds');
    });
  });

  it('requires the templateId to be the candidate id', () => {
    const other = { ...sampleDesign(), templateId: 'something-else' };
    expect(codes(checkCandidate(other, sampleCandidate(), []))).toContain('template-id');
  });

  it('refuses fonts that are not bundled', () => {
    const odd = sampleText('vintage', { y: 90 }, { fontFamily: 'Comic Sans' });
    expect(codes(checkCandidate(withVintage(odd), sampleCandidate(), []))).toContain('font');
  });

  describe('pictures', () => {
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const photo = {
      ...sampleDesign(),
      assets: { vineyard: { dataUrl: png } },
      elements: [
        sampleDesign().elements[0],
        {
          id: 'photo',
          type: 'image',
          x: 30,
          y: 60,
          width: 30,
          height: 20,
          rotation: 0,
          opacity: 1,
          assetId: 'vineyard',
          style: { fit: 'cover' },
        },
        ...sampleDesign().elements.slice(1),
      ],
    } as Design;

    it('refuses a picture without a LICENSES.md entry', () => {
      expect(codes(checkCandidate(photo, sampleCandidate(), []))).toContain('image');
    });

    it('accepts a picture listed in LICENSES.md under the candidate id', () => {
      const licensedPictures = new Set(['cand-20261216-quiet-gold/vineyard']);
      expect(checkCandidate(photo, sampleCandidate(), [], { licensedPictures })).toEqual([]);
    });

    it("accepts an empty photo spot for the buyer's photo: it has no picture to license", () => {
      const spot = {
        ...photo,
        assets: {},
        elements: photo.elements.map((element) =>
          element.type === 'image'
            ? { ...element, assetId: null, style: { fit: 'cover', clip: 'arch' } }
            : element,
        ),
      } as Design;
      expect(checkCandidate(spot, sampleCandidate(), [])).toEqual([]);
    });

    it('does not take the entry of another template for it', () => {
      const licensedPictures = new Set(['classic/vineyard']);
      expect(codes(checkCandidate(photo, sampleCandidate(), [], { licensedPictures }))).toContain(
        'image',
      );
    });
  });

  it('refuses a graphic that is not in the library', () => {
    const elements = [...sampleDesign().elements, sampleGraphic({ graphicId: 'no-such-graphic' })];
    expect(codes(checkCandidate(sampleDesign(elements), sampleCandidate(), []))).toContain(
      'graphic',
    );
  });

  it('accepts text effects: an outline, a shadow and a 3D block', () => {
    const vintage = sampleText(
      'vintage',
      { y: 70 },
      {
        outline: { color: '#ffffff', widthMm: 0.4 },
        shadow: { color: '#00000066', offsetXMm: 0.6, offsetYMm: 0.6, blurMm: 0.8 },
        extrude: { color: '#5c2a2a', depthMm: 1.5, angleDeg: 45 },
      },
    );
    expect(checkCandidate(withVintage(vintage), sampleCandidate(), [])).toEqual([]);
  });

  it('accepts a graphic from the library', () => {
    const elements = [...sampleDesign().elements, sampleGraphic()];
    expect(checkCandidate(sampleDesign(elements), sampleCandidate(), [])).toEqual([]);
  });

  it('keeps text inside the safe margin and other elements inside the bleed', () => {
    const outside = sampleText('vintage', { y: 90, x: 1 });
    expect(codes(checkCandidate(withVintage(outside), sampleCandidate(), []))).toContain('bounds');
    const wideFrame = { ...sampleFrame, x: -5, width: 100 };
    const elements = [wideFrame, ...sampleDesign().elements.slice(1)];
    expect(codes(checkCandidate(sampleDesign(elements), sampleCandidate(), []))).toContain(
      'bounds',
    );
  });

  it('requires a role for every text, and only for texts that exist', () => {
    const missing = sampleCandidate({ fields: { estate: 'estate', wine: 'wine' } });
    expect(codes(checkCandidate(sampleDesign(), missing, []))).toContain('fields');
    const extra = sampleCandidate({ fields: { ...sampleCandidate().fields, ghost: 'detail' } });
    expect(codes(checkCandidate(sampleDesign(), extra, []))).toContain('fields');
  });

  it('requires a clear hierarchy: at least three texts, one of them a name', () => {
    const fields = { estate: 'detail', wine: 'detail', vintage: 'detail' } as const;
    expect(codes(checkCandidate(sampleDesign(), sampleCandidate({ fields }), []))).toContain(
      'hierarchy',
    );
  });

  it('refuses text below 6 pt', () => {
    const tiny = sampleText('vintage', { y: 90 }, { fontSizePt: 5 });
    expect(codes(checkCandidate(withVintage(tiny), sampleCandidate(), []))).toContain('font-size');
  });

  it('refuses empty texts', () => {
    const empty = sampleText('vintage', { y: 90, text: '  ' });
    expect(codes(checkCandidate(withVintage(empty), sampleCandidate(), []))).toContain(
      'empty-text',
    );
  });

  it('refuses text with too little contrast to its background', () => {
    const pale = sampleText('vintage', { y: 90 }, { color: '#e8e0d0' });
    expect(codes(checkCandidate(withVintage(pale), sampleCandidate(), []))).toContain('contrast');
  });

  it('refuses a near copy of an existing template or candidate', () => {
    const others = [{ id: 'classic', design: sampleDesign() }];
    expect(codes(checkCandidate(sampleDesign(), sampleCandidate(), others))).toContain(
      'near-duplicate',
    );
  });
});

describe('textBackground', () => {
  it('is white paper without anything behind the text', () => {
    expect(textBackground(sampleDesign(), 1)).toBe('#ffffff');
  });

  it('is the fill of the topmost opaque shape below the text that covers its centre', () => {
    const panel = { ...sampleFrame, id: 'panel', style: { ...sampleFrame.style, fill: '#1d2a24' } };
    const design = sampleDesign([panel as never, sampleText('estate', {}, { color: '#f4ecd8' })]);
    expect(textBackground(design, 1)).toBe('#1d2a24');
  });

  it('is unknown (null) when a graphic lies behind the text', () => {
    const art = sampleGraphic({ x: 0, y: 0, width: 90, height: 120 });
    expect(textBackground(sampleDesign([art, sampleText('estate')]), 1)).toBeNull();
  });
});

describe('similarity', () => {
  it('is 1 for the same design and lower for a different one', () => {
    expect(similarity(sampleDesign(), sampleDesign())).toBe(1);
    const other = sampleDesign([
      sampleText(
        'estate',
        { y: 70 },
        { fontFamily: 'Bebas Neue', color: '#111111', fontSizePt: 30 },
      ),
    ]);
    expect(similarity(sampleDesign(), other)).toBeLessThan(0.5);
  });
});

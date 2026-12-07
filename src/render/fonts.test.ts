import { afterEach, describe, expect, it, vi } from 'vitest';
import { sampleDesign } from '../model/testing/fixtures';
import { DEFAULT_FONT_FAMILY, cssFontFamily } from '../fonts/fonts';
import { createEmptyDesign, type Design, type TextElement } from '../model/schema';
import { designFontSpecs, loadFonts, setFontPreparer } from './fonts';

describe('designFontSpecs', () => {
  it('lists each font used by text elements once, sorted', () => {
    const design = sampleDesign();
    const title = design.elements.find((element) => element.type === 'text') as TextElement;
    const second: TextElement = {
      ...title,
      id: 'second',
      style: { ...title.style, fontFamily: 'Inter', fontStyle: 'normal', fontWeight: 'normal' },
    };
    const third: TextElement = { ...second, id: 'third' };
    design.elements.push(second, third);
    expect(designFontSpecs(design)).toEqual([
      'italic bold 16px serif',
      'normal normal 16px "Inter", sans-serif',
    ]);
  });

  it('adds the default font for a collar label on a label without text', () => {
    const design = {
      ...createEmptyDesign(),
      collar: { enabled: true, text: 'Anna', background: '#ffffff' },
    };
    expect(designFontSpecs(design)).toEqual([
      `normal normal 16px ${cssFontFamily(DEFAULT_FONT_FAMILY)}`,
    ]);
  });

  it("with a collar template: the template's own fonts, not the automatic collar's", () => {
    const title = sampleDesign().elements.find((element) => element.type === 'text') as TextElement;
    const design = {
      ...createEmptyDesign(),
      collar: {
        enabled: true,
        text: '',
        background: '#ffffff',
        template: {
          id: 'gold',
          seal: null,
          widthMm: 50,
          heightMm: 18,
          elements: [
            {
              ...title,
              style: {
                ...title.style,
                fontFamily: 'Cinzel',
                fontStyle: 'normal',
                fontWeight: 'normal',
              },
            },
          ],
        },
      },
    } satisfies Design;
    expect(designFontSpecs(design)).toEqual(['normal normal 16px "Cinzel", serif']);
  });

  it('with several texts (on the band and on the seal): all their fonts', () => {
    const title = sampleDesign().elements.find((element) => element.type === 'text') as TextElement;
    const text = (fontFamily: string, id: string): TextElement => ({
      ...title,
      id,
      style: { ...title.style, fontFamily, fontStyle: 'normal', fontWeight: 'normal' },
    });
    const design = {
      ...createEmptyDesign(),
      collar: {
        enabled: true,
        text: '',
        background: '#ffffff',
        template: {
          id: 'gold',
          seal: { photo: false },
          widthMm: 150,
          heightMm: 55,
          elements: [text('Cinzel', 'name'), text('Lora', 'year')],
        },
      },
    } satisfies Design;
    expect(designFontSpecs(design).sort()).toEqual(
      ['normal normal 16px "Cinzel", serif', `normal normal 16px ${cssFontFamily('Lora')}`].sort(),
    );
  });

  it('is empty without text elements', () => {
    const design = sampleDesign();
    design.elements = design.elements.filter((element) => element.type !== 'text');
    expect(designFontSpecs(design)).toEqual([]);
  });
});

describe('loadFonts', () => {
  const loaded: string[] = [];
  vi.stubGlobal('document', {
    fonts: {
      load: (spec: string) => {
        loaded.push(spec);
        return Promise.resolve([]);
      },
    },
  });

  afterEach(() => {
    setFontPreparer(null);
    loaded.length = 0;
  });

  it('loads every font through the browser', async () => {
    await loadFonts(['normal normal 16px "Inter", sans-serif']);
    expect(loaded).toEqual(['normal normal 16px "Inter", sans-serif']);
  });

  it('first lets a preparer make the fonts available (the embedded app, see src/embed)', async () => {
    const order: string[] = [];
    setFontPreparer((specs) => {
      order.push(`prepare ${specs.join('|')}`);
      return Promise.resolve();
    });
    await loadFonts(['a', 'b']);
    order.push(...loaded.map((spec) => `load ${spec}`));
    expect(order).toEqual(['prepare a|b', 'load a', 'load b']);
  });

  it('still loads the fonts when the preparer fails (they fall back to a generic font)', async () => {
    setFontPreparer(() => Promise.reject(new Error('offline')));
    await expect(loadFonts(['a'])).resolves.toBeUndefined();
    expect(loaded).toEqual(['a']);
  });
});

import { describe, expect, it } from 'vitest';
import { designSchema } from '../model/schema';
import { sampleDesign } from '../model/testing/fixtures';
import { EFFECT_STYLES, effectStyle, effectStyleSample, isEffectStyle } from './textEffectStyles';

const COLORS = ['#7b1e3a', '#ffffff', '#f4c430', '#000000', '#2a6f97cc'];

function textStyle(color: string, fontSizePt: number) {
  const text = sampleDesign().elements.find((element) => element.type === 'text');
  if (text?.type !== 'text') throw new Error('fixture changed');
  return { ...text.style, color, fontSizePt };
}

describe('ready-made text effect styles', () => {
  it('none first, then five looks', () => {
    expect(EFFECT_STYLES).toEqual(['none', 'soft', 'sticker', 'retro', 'comic', 'neon']);
  });

  it.each(COLORS)('every style is a valid design at any text size, in the colour %s', (color) => {
    for (const name of EFFECT_STYLES) {
      for (const fontSizePt of [1, 6, 24, 96, 400]) {
        const style = textStyle(color, fontSizePt);
        const design = sampleDesign();
        design.elements = design.elements.map((element) =>
          element.type === 'text'
            ? { ...element, style: { ...style, ...effectStyle(name, style) } }
            : element,
        );
        // Through JSON, as in a design file: an effect that is off is left out.
        const result = designSchema.safeParse(JSON.parse(JSON.stringify(design)));
        expect(result.error?.issues ?? [], `${name}, ${String(fontSizePt)} pt`).toEqual([]);
      }
    }
  });

  it('"none" switches every effect off; the others switch at least one on', () => {
    const style = textStyle('#7b1e3a', 24);
    expect(effectStyle('none', style)).toEqual({
      outline: undefined,
      shadow: undefined,
      extrude: undefined,
    });
    for (const name of EFFECT_STYLES.slice(1)) {
      expect(Object.values(effectStyle(name, style)).some(Boolean), name).toBe(true);
    }
  });

  it('the effects grow with the text', () => {
    const small = effectStyle('retro', textStyle('#7b1e3a', 20)).extrude?.depthMm ?? 0;
    const large = effectStyle('retro', textStyle('#7b1e3a', 60)).extrude?.depthMm ?? 0;
    expect(large / small).toBeCloseTo(3, 1);
  });

  it('knows which style a text has', () => {
    const style = textStyle('#7b1e3a', 24);
    expect(isEffectStyle('none', style)).toBe(true);
    const sticker = { ...style, ...effectStyle('sticker', style) };
    expect(isEffectStyle('sticker', sticker)).toBe(true);
    expect(isEffectStyle('none', sticker)).toBe(false);
    expect(isEffectStyle('retro', sticker)).toBe(false);
  });

  it("the sample is a valid small label in the text's font, colour and the style", () => {
    const style = textStyle('#ffffff', 24);
    const sample = effectStyleSample('comic', style);
    expect(designSchema.safeParse(JSON.parse(JSON.stringify(sample))).success).toBe(true);
    const [background, letters] = sample.elements;
    if (background?.type !== 'shape' || letters?.type !== 'text') throw new Error('changed');
    expect(letters.style.fontFamily).toBe(style.fontFamily);
    expect(letters.style.color).toBe('#ffffff');
    expect(letters.style.outline).toBeDefined();
    // White letters on a dark ground, dark ones on a light ground.
    expect(background.style.fill).not.toBe('#ffffff');
  });
});

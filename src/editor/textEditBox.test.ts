import { describe, expect, it } from 'vitest';
import type { TextElement } from '../model/schema';
import { MIN_TYPING_FONT_PX, grownHeightMm, textEditBox, typingPaddingPx } from './textEditBox';
import { pointsToMm } from './units';

const text = (style: Partial<TextElement['style']> = {}, box: Partial<TextElement> = {}) =>
  ({
    id: 't1',
    type: 'text',
    x: 10,
    y: 20,
    width: 60,
    height: 15,
    rotation: 0,
    opacity: 1,
    text: 'Riesling',
    style: {
      fontFamily: 'EB Garamond',
      fontSizePt: 72,
      fontWeight: 'bold',
      fontStyle: 'italic',
      color: '#7b1e3aff',
      align: 'center',
      lineHeight: 1.2,
      letterSpacingEm: 0.1,
      curveDeg: 0,
      ...style,
    },
    ...box,
  }) satisfies TextElement;

describe('textEditBox (the box for typing on the label, exactly over the text)', () => {
  const pxPerMm = 4;
  const origin = 12; // the bleed, in px

  it('sits on the text box, rotated around its centre like the design', () => {
    const box = textEditBox(text({}, { rotation: 15 }), pxPerMm, origin);
    // Centre of the box: origin + (x + width/2) mm, origin + (y + height/2) mm.
    expect(box.centreX).toBe(12 + 40 * 4);
    expect(box.centreY).toBe(12 + 27.5 * 4);
    expect(box.rotation).toBe(15);
    expect(box.width * box.scale).toBeCloseTo(60 * 4);
    expect(box.height * box.scale).toBeCloseTo(15 * 4);
  });

  it("uses the text's font, size, colour, alignment, line height and letter spacing", () => {
    const box = textEditBox(text(), pxPerMm, origin);
    const fontPx = pointsToMm(72) * 4;
    expect(box.fontSize * box.scale).toBeCloseTo(fontPx);
    expect(box.letterSpacing * box.scale).toBeCloseTo(0.1 * fontPx);
    expect(box.fontFamily).toContain('EB Garamond');
    expect(box).toMatchObject({
      fontWeight: 'bold',
      fontStyle: 'italic',
      color: '#7b1e3aff',
      align: 'center',
      lineHeight: 1.2,
      singleLine: false,
    });
  });

  it('types at 16 px at least and shrinks the box back, so phones do not zoom in', () => {
    const small = textEditBox(text({ fontSizePt: 8 }), pxPerMm, origin);
    const fontPx = pointsToMm(8) * 4;
    expect(fontPx).toBeLessThan(MIN_TYPING_FONT_PX);
    expect(small.fontSize).toBe(MIN_TYPING_FONT_PX);
    expect(small.scale).toBeCloseTo(fontPx / MIN_TYPING_FONT_PX);
    // On screen it is as large as the text itself.
    expect(small.fontSize * small.scale).toBeCloseTo(fontPx);
    expect(small.width * small.scale).toBeCloseTo(60 * 4);

    const large = textEditBox(text({ fontSizePt: 72 }), pxPerMm, origin);
    expect(large.scale).toBe(1);
  });

  it('types a curved text straight, on one line', () => {
    expect(textEditBox(text({ curveDeg: 120 }), pxPerMm, origin).singleLine).toBe(true);
  });
});

describe('grownHeightMm (the text box grows while typing, so no line is cut off)', () => {
  const pxPerMm = 4;

  it('grows the box to the typed lines, in mm', () => {
    const box = textEditBox(text(), pxPerMm, 0); // 15 mm high = 60 px
    expect(grownHeightMm(box, 120, pxPerMm)).toBeCloseTo(30);
  });

  it('counts the scale of a small text (typed at 16 px)', () => {
    const box = textEditBox(text({ fontSizePt: 8 }), pxPerMm, 0);
    expect(grownHeightMm(box, box.height * 2, pxPerMm)).toBeCloseTo(30);
  });

  it('keeps the height while the lines fit, and never shrinks it', () => {
    const box = textEditBox(text(), pxPerMm, 0);
    expect(grownHeightMm(box, 60, pxPerMm)).toBeNull();
    expect(grownHeightMm(box, 60.4, pxPerMm)).toBeNull(); // rounding, not a new line
    expect(grownHeightMm(box, 30, pxPerMm)).toBeNull();
  });
});

describe('typingPaddingPx (typing a text that sits in the middle or at the bottom of its box)', () => {
  const box = (verticalAlign?: 'top' | 'middle' | 'bottom') =>
    textEditBox(text(verticalAlign ? { verticalAlign } : {}), 4, 0);

  it('passes the alignment on to the typing box, top when the text has none', () => {
    expect(box().verticalAlign).toBe('top');
    expect(box('middle').verticalAlign).toBe('middle');
  });

  it('moves the lines down by the free space: none, half or all of it', () => {
    const height = box().height;
    expect(typingPaddingPx(box('top'), height - 20)).toBe(0);
    expect(typingPaddingPx(box('middle'), height - 20)).toBe(10);
    expect(typingPaddingPx(box('bottom'), height - 20)).toBe(20);
  });

  it('never moves them up when the lines need more room than the box', () => {
    expect(typingPaddingPx(box('bottom'), box().height + 30)).toBe(0);
  });

  it('types a curved text, which is centred on its arc, at the top as before', () => {
    expect(
      typingPaddingPx(textEditBox(text({ curveDeg: 90, verticalAlign: 'bottom' }), 4, 0), 10),
    ).toBe(0);
  });
});

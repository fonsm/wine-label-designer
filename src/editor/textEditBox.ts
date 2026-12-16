// Typing a text directly on the label (decided by the project owner, 2026-12-15): a text box
// over the label text, in the same place, rotation and look, while the label text itself is
// hidden. A design's box rotates around its centre, as CSS does, so the box is placed by its
// centre. A curved text is typed straight, on one line, and curves again afterwards.
import { cssFontFamily } from '../fonts/fonts';
import type { TextElement } from '../model/schema';
import { pointsToMm } from './units';

/**
 * Phones zoom into a text field whose text is smaller than this when it gets the focus. The box
 * types at least this large and is scaled down to the label's size instead.
 */
export const MIN_TYPING_FONT_PX = 16;

export interface TextEditBox {
  /** The box's centre in the canvas wrapper, in px (label bleed included). */
  centreX: number;
  centreY: number;
  /** Size and font before `scale`: on screen, multiply by it. */
  width: number;
  height: number;
  fontSize: number;
  letterSpacing: number;
  scale: number;
  rotation: number;
  fontFamily: string;
  fontWeight: 'normal' | 'bold';
  fontStyle: 'normal' | 'italic';
  color: string;
  align: TextElement['style']['align'];
  lineHeight: number;
  /** Where the lines sit in the box; a curved text is typed at the top. */
  verticalAlign: 'top' | 'middle' | 'bottom';
  /** A curved text has one line: Enter ends typing instead of starting a new line. */
  singleLine: boolean;
}

/** Where and how to show the typing box for this text, at this zoom. `origin`: the bleed in px. */
export function textEditBox(element: TextElement, pxPerMm: number, origin: number): TextEditBox {
  const { style } = element;
  const fontPx = pointsToMm(style.fontSizePt) * pxPerMm;
  const grow = fontPx > 0 && fontPx < MIN_TYPING_FONT_PX ? MIN_TYPING_FONT_PX / fontPx : 1;
  return {
    centreX: origin + (element.x + element.width / 2) * pxPerMm,
    centreY: origin + (element.y + element.height / 2) * pxPerMm,
    width: element.width * pxPerMm * grow,
    height: element.height * pxPerMm * grow,
    fontSize: fontPx * grow,
    letterSpacing: style.letterSpacingEm * fontPx * grow,
    scale: 1 / grow,
    rotation: element.rotation,
    fontFamily: cssFontFamily(style.fontFamily),
    fontWeight: style.fontWeight,
    fontStyle: style.fontStyle,
    color: style.color,
    align: style.align,
    lineHeight: style.lineHeight,
    verticalAlign: style.curveDeg !== 0 ? 'top' : (style.verticalAlign ?? 'top'),
    singleLine: style.curveDeg !== 0,
  };
}

/**
 * Space above the lines in the typing box (px, before `scale`), so typed lines sit where the
 * label draws them: none at the top, half the free space in the middle, all of it at the bottom.
 * `contentPx`: the lines' own height (the box's scroll height without this padding).
 */
export function typingPaddingPx(box: TextEditBox, contentPx: number): number {
  const free = Math.max(0, box.height - contentPx);
  return box.verticalAlign === 'middle' ? free / 2 : box.verticalAlign === 'bottom' ? free : 0;
}

/**
 * The text box's new height (mm) when the typed lines need more room than it has (`neededPx`:
 * the typing box's scroll height), or null while they fit. The box only grows, like most
 * graphics tools do, so a label never loses a line it was typed with.
 */
export function grownHeightMm(box: TextEditBox, neededPx: number, pxPerMm: number): number | null {
  // Less than a pixel is rounding, not a new line.
  if (neededPx <= box.height + 1) return null;
  return (neededPx * box.scale) / pxPerMm;
}

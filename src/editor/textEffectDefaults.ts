// What a text's effects start with when they are switched on in the text toolbar, and the one
// number the toolbar shows for a shadow's offset (docs/specs/editor.md, "Text effects").
import { contrastRatio } from '../collar/defaults';
import type { TextElement } from '../model/schema';
import { round2 } from '../util/numbers';

type Style = TextElement['style'];
type Shadow = NonNullable<Style['shadow']>;

const WHITE = '#ffffff';
const DARK = '#1a1a1a';

/** An outline of 0.4 mm in white or near black, whichever stands out more from the letters. */
export function firstOutline(color: string): NonNullable<Style['outline']> {
  const letters = color.slice(0, 7);
  const outline = contrastRatio(WHITE, letters) >= contrastRatio(DARK, letters) ? WHITE : DARK;
  return { color: outline, widthMm: 0.4 };
}

/** A soft, see-through shadow, half a millimetre down to the right. */
export const FIRST_SHADOW: Shadow = {
  color: '#00000059',
  offsetXMm: 0.5,
  offsetYMm: 0.5,
  blurMm: 0.5,
};

/**
 * How far the sliders of the "Effects" block go (mm): the sizes that look good on a label, so a
 * small movement makes a small change. The design format allows more (model/schema.ts).
 */
export const EFFECT_SLIDER_MAX_MM = {
  outlineWidth: 2,
  shadowOffset: 5,
  shadowBlur: 5,
  extrudeDepth: 6,
} as const;

/** Mixes a colour (#rrggbb) with another by `amount` (0 to 1). */
function mix(color: string, other: string, amount: number): string {
  const channel = (hex: string, offset: number) => parseInt(hex.slice(offset, offset + 2), 16);
  return `#${[1, 3, 5]
    .map((offset) => {
      const value = channel(color, offset) * (1 - amount) + channel(other, offset) * amount;
      return Math.round(value).toString(16).padStart(2, '0');
    })
    .join('')}`;
}

/**
 * A block 1 mm deep, down to the right: a darker shade of light or bright letters, a lighter one
 * of dark letters, so the letters stay apart from their block.
 */
export function firstExtrude(color: string): NonNullable<Style['extrude']> {
  const letters = color.slice(0, 7);
  const dark = contrastRatio(letters, '#000000') < contrastRatio(letters, WHITE);
  return {
    color: dark ? mix(letters, WHITE, 0.55) : mix(letters, '#000000', 0.5),
    depthMm: 1,
    angleDeg: 45,
  };
}

/** The shadow's offset as one number: the longer of its two offsets. */
export function shadowOffsetMm(shadow: Shadow): number {
  return Math.max(Math.abs(shadow.offsetXMm), Math.abs(shadow.offsetYMm));
}

/** The shadow at another offset (mm), in the same direction (without one: down to the right). */
export function withShadowOffset(shadow: Shadow, offsetMm: number): Shadow {
  const current = shadowOffsetMm(shadow);
  if (current === 0) return { ...shadow, offsetXMm: offsetMm, offsetYMm: offsetMm };
  const scale = offsetMm / current;
  return {
    ...shadow,
    offsetXMm: round2(shadow.offsetXMm * scale),
    offsetYMm: round2(shadow.offsetYMm * scale),
  };
}

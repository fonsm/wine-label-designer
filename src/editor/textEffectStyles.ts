// Ready-made text effects for the "Effects" block (decided by the project owner, 2026-12-18): one
// click gives a finished look, the sliders change it afterwards. A style only sets the three
// effects: the text keeps its font, size and colour. Its sizes are shares of the text's size, so
// it looks the same on a small and a large text.
import { contrastRatio } from '../collar/defaults';
import {
  MAX_EXTRUDE_DEPTH_MM,
  MAX_OUTLINE_MM,
  MAX_SHADOW_BLUR_MM,
  MAX_SHADOW_OFFSET_MM,
  createEmptyDesign,
  type Design,
  type TextElement,
} from '../model/schema';
import { clamp, round2 } from '../util/numbers';
import { firstExtrude, firstOutline } from './textEffectDefaults';
import { pointsToMm } from './units';

type Style = TextElement['style'];
type Effects = Pick<Style, 'outline' | 'shadow' | 'extrude'>;

export const EFFECT_STYLES = ['none', 'soft', 'sticker', 'retro', 'comic', 'neon'] as const;
export type EffectStyleName = (typeof EFFECT_STYLES)[number];

/** The smallest outline or block (mm): an effect that is on always has a size. */
const MIN_SIZE_MM = 0.05;

/** The effects of a ready-made style for a text of this size and colour. */
export function effectStyle(
  name: EffectStyleName,
  text: Pick<Style, 'color' | 'fontSizePt'>,
): Effects {
  const size = pointsToMm(text.fontSizePt);
  const part = (share: number, min: number, max: number) => round2(clamp(share * size, min, max));
  const outline = (share: number) => part(share, MIN_SIZE_MM, MAX_OUTLINE_MM);
  const depth = (share: number) => part(share, MIN_SIZE_MM, MAX_EXTRUDE_DEPTH_MM);
  const offset = (share: number) => part(share, 0, MAX_SHADOW_OFFSET_MM);
  const blur = (share: number) => part(share, 0, MAX_SHADOW_BLUR_MM);
  const letters = text.color.slice(0, 7);
  const off: Effects = { outline: undefined, shadow: undefined, extrude: undefined };
  switch (name) {
    case 'none':
      return off;
    case 'soft':
      return {
        ...off,
        shadow: {
          color: '#00000066',
          offsetXMm: offset(0.04),
          offsetYMm: offset(0.06),
          blurMm: blur(0.1),
        },
      };
    case 'sticker':
      // Cut out with an edge, lying on the label.
      return {
        ...off,
        outline: { color: firstOutline(letters).color, widthMm: outline(0.07) },
        shadow: {
          color: '#00000073',
          offsetXMm: offset(0.03),
          offsetYMm: offset(0.05),
          blurMm: blur(0.08),
        },
      };
    case 'retro':
      return { ...off, extrude: { ...firstExtrude(letters), depthMm: depth(0.12) } };
    case 'comic': {
      // Light letters: outline and block dark. Dark letters: a light outline, the block as dark
      // as the letters.
      const edge = firstOutline(letters).color;
      return {
        ...off,
        outline: { color: edge, widthMm: outline(0.035) },
        extrude: {
          color: edge === '#ffffff' ? letters : edge,
          depthMm: depth(0.1),
          angleDeg: 45,
        },
      };
    }
    case 'neon':
      // A glow in the letters' own colour.
      return {
        ...off,
        shadow: { color: letters, offsetXMm: 0, offsetYMm: 0, blurMm: blur(0.22) },
      };
  }
}

/** Whether a text's effects are exactly this ready-made style's. */
export function isEffectStyle(name: EffectStyleName, style: Style): boolean {
  const { outline, shadow, extrude } = effectStyle(name, style);
  return (
    style.outline?.color === outline?.color &&
    style.outline?.widthMm === outline?.widthMm &&
    style.shadow?.color === shadow?.color &&
    style.shadow?.offsetXMm === shadow?.offsetXMm &&
    style.shadow?.offsetYMm === shadow?.offsetYMm &&
    style.shadow?.blurMm === shadow?.blurMm &&
    style.extrude?.color === extrude?.color &&
    style.extrude?.depthMm === extrude?.depthMm &&
    style.extrude?.angleDeg === extrude?.angleDeg
  );
}

const SAMPLE_WIDTH_MM = 40;
const SAMPLE_HEIGHT_MM = 30;
const SAMPLE_PT = 60;

/** "Aa" in a style, in the text's font and colour, as a small label to draw (its picture). */
export function effectStyleSample(
  name: EffectStyleName,
  text: Pick<Style, 'color' | 'fontFamily' | 'fontWeight' | 'fontStyle'>,
): Design {
  const color = text.color.slice(0, 7);
  // Light letters need a dark ground to be seen.
  const fill = contrastRatio(color, '#f6f1e8') >= 2 ? '#f6f1e8' : '#4a4340';
  const box = {
    x: 0,
    y: 0,
    width: SAMPLE_WIDTH_MM,
    height: SAMPLE_HEIGHT_MM,
    rotation: 0,
    opacity: 1,
  };
  const size = { color, fontSizePt: SAMPLE_PT };
  return {
    ...createEmptyDesign(),
    labelSize: { widthMm: SAMPLE_WIDTH_MM, heightMm: SAMPLE_HEIGHT_MM },
    elements: [
      {
        ...box,
        id: 'ground',
        type: 'shape',
        shape: 'rect',
        style: { fill, stroke: null, strokeWidthMm: 0, cornerRadiusMm: 0 },
      },
      {
        ...box,
        id: 'sample',
        type: 'text',
        text: 'Aa',
        style: {
          ...size,
          fontFamily: text.fontFamily,
          fontWeight: text.fontWeight,
          fontStyle: text.fontStyle,
          align: 'center',
          verticalAlign: 'middle',
          lineHeight: 1,
          letterSpacingEm: 0,
          curveDeg: 0,
          ...effectStyle(name, size),
        },
      },
    ],
  };
}

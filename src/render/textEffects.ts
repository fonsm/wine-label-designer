// Text effects (schema version 11, decided by the project owner on 2026-12-18): an outline, a
// shadow and a 3D block, sized in mm. The pure part: what they are in pixels and how far they
// reach out of the text's box. They are drawn by drawTextEffects.ts, the same for the editor,
// the 3D preview, the thumbnails and the PDF.
import type { TextElement } from '../model/schema';

type TextStyle = TextElement['style'];

/** The effects in pixels of the drawing. The block is its offset at its deepest. */
export interface TextEffectsPx {
  /** `width`: how far the outline reaches out from the letters. */
  outline?: { color: string; width: number };
  shadow?: { color: string; offsetX: number; offsetY: number; blur: number };
  extrude?: { color: string; dx: number; dy: number };
}

/** How far something reaches beyond each side of the text's box (mm, never negative). */
export interface Reach {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const NO_REACH: Reach = { left: 0, top: 0, right: 0, bottom: 0 };

/** The 3D block's copies of the letters lie at most this far apart, so it looks solid. */
export const EXTRUDE_STEP_PX = 0.5;
/** However deep the block, it is drawn with at most this many copies. */
export const MAX_EXTRUDE_COPIES = 400;

export function hasTextEffects(style: TextStyle): boolean {
  return Boolean(style.outline ?? style.shadow ?? style.extrude);
}

/** The block's offset at its deepest, in mm: `depthMm` towards `angleDeg`, clockwise. */
function extrudeOffsetMm(extrude: NonNullable<TextStyle['extrude']>) {
  const radians = (extrude.angleDeg * Math.PI) / 180;
  return { x: extrude.depthMm * Math.cos(radians), y: extrude.depthMm * Math.sin(radians) };
}

export function textEffectsPx(style: TextStyle, pxPerMm: number): TextEffectsPx {
  const { outline, shadow, extrude } = style;
  const effects: TextEffectsPx = {};
  if (outline) effects.outline = { color: outline.color, width: outline.widthMm * pxPerMm };
  if (shadow) {
    effects.shadow = {
      color: shadow.color,
      offsetX: shadow.offsetXMm * pxPerMm,
      offsetY: shadow.offsetYMm * pxPerMm,
      blur: shadow.blurMm * pxPerMm,
    };
  }
  if (extrude) {
    const offset = extrudeOffsetMm(extrude);
    effects.extrude = { color: extrude.color, dx: offset.x * pxPerMm, dy: offset.y * pxPerMm };
  }
  return effects;
}

/**
 * How far a text's effects reach out of its box, in mm: the outline all round, the block
 * (outlined like the letters) towards its angle, and the shadow of both, with its blur.
 */
export function textEffectReachMm(style: TextStyle): Reach {
  const outline = style.outline?.widthMm ?? 0;
  const block = style.extrude ? extrudeOffsetMm(style.extrude) : { x: 0, y: 0 };
  const letters: Reach = {
    left: outline + Math.max(0, -block.x),
    top: outline + Math.max(0, -block.y),
    right: outline + Math.max(0, block.x),
    bottom: outline + Math.max(0, block.y),
  };
  const { shadow } = style;
  if (!shadow) return letters;
  const blur = shadow.blurMm;
  return {
    left: Math.max(letters.left, letters.left - shadow.offsetXMm + blur),
    top: Math.max(letters.top, letters.top - shadow.offsetYMm + blur),
    right: Math.max(letters.right, letters.right + shadow.offsetXMm + blur),
    bottom: Math.max(letters.bottom, letters.bottom + shadow.offsetYMm + blur),
  };
}

/**
 * Where the 3D block's copies of the letters go, from the deepest (dx, dy) forwards, at most
 * EXTRUDE_STEP_PX apart and at most MAX_EXTRUDE_COPIES of them. The letters themselves (0, 0)
 * are not included.
 */
export function extrudeOffsets(dx: number, dy: number): { x: number; y: number }[] {
  const depth = Math.hypot(dx, dy);
  const copies = Math.min(MAX_EXTRUDE_COPIES, Math.ceil(depth / EXTRUDE_STEP_PX));
  const offsets: { x: number; y: number }[] = [];
  for (let step = copies; step >= 1; step--) {
    offsets.push({ x: (dx * step) / copies, y: (dy * step) / copies });
  }
  return offsets;
}

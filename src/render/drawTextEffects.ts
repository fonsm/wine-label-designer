// Draws a text with effects (textEffects.ts) as one Konva shape: the 3D block's copies of the
// letters from the deepest forwards, then the letters with their outline over it, and the shadow
// of all of it at once. Used by the editor's canvas (react-konva) and the label renderer (the 3D
// preview, the thumbnails and the PDF), so the effects look the same everywhere.
import type Konva from 'konva';
import type { SceneCanvas as KonvaSceneCanvas } from 'konva/lib/Canvas';
import type { Context } from 'konva/lib/Context';
import type { ElementNode, TextNode } from './elementNodes';
import { KonvaText, SceneCanvas, TextPath } from './konva';
import { extrudeOffsets, type TextEffectsPx } from './textEffects';

export type EffectTextNode = Extract<ElementNode, { kind: 'effectText' }>;

type Letters = InstanceType<typeof KonvaText> | InstanceType<typeof TextPath>;

/**
 * The letters in one colour, outlined: Konva draws a stroke on the letters' edge, half of it
 * outside; the fill drawn after it covers the inner half, so `width` shows outside.
 */
function letters(node: TextNode, fill: string, outline: TextEffectsPx['outline']): Letters {
  const stroke = outline
    ? { stroke: outline.color, strokeWidth: 2 * outline.width, fillAfterStrokeEnabled: true }
    : {};
  return node.kind === 'text'
    ? new KonvaText({ ...node.config, fill, ...stroke })
    : new TextPath({ ...node.config, fill, ...stroke });
}

/** Draws the letters with their own drawing, at their own place in the text's box. */
function drawLetters(context: Context, shape: Letters, dx = 0, dy = 0): void {
  // Konva's own drawing of a text (its line breaking, alignment and spacing), not its place:
  // that is the surrounding shape's.
  const draw = shape.getSceneFunc() as (context: Context, shape: Letters) => void;
  context.save();
  context.translate(shape.x() + dx, shape.y() + dy);
  draw.call(shape, context, shape);
  context.restore();
}

/** One picture for the whole text while it gets its shadow or is see-through; reused. */
let buffer: KonvaSceneCanvas | undefined;

/**
 * The shape for a text with effects. Its shadow is drawn in the text's own direction, so it
 * turns with the text, as in the PDF (which places the text's picture turned).
 */
export function effectTextConfig(node: EffectTextNode): Konva.ShapeConfig {
  const { effects, width, height } = node;
  const { outline, shadow, extrude } = effects;
  const { fill } = node.text.config;
  const color = typeof fill === 'string' ? fill : '#000000';
  const front = letters(node.text, color, outline);
  // The block is outlined like the letters, in its own colour, so it is as thick as they are.
  const block = extrude
    ? letters(
        node.text,
        extrude.color,
        outline ? { color: extrude.color, width: outline.width } : undefined,
      )
    : null;
  const offsets = extrude ? extrudeOffsets(extrude.dx, extrude.dy) : [];
  const drawStack = (context: Context) => {
    context.setAttr('lineJoin', 'round');
    if (block) for (const offset of offsets) drawLetters(context, block, offset.x, offset.y);
    drawLetters(context, front);
  };
  // How far the letters and their block reach out of the box (px).
  const spread = outline?.width ?? 0;
  const local = {
    left: -spread + Math.min(0, extrude?.dx ?? 0),
    top: -spread + Math.min(0, extrude?.dy ?? 0),
    right: width + spread + Math.max(0, extrude?.dx ?? 0),
    bottom: height + spread + Math.max(0, extrude?.dy ?? 0),
  };

  return {
    width,
    height,
    listening: false,
    sceneFunc: (context) => {
      const native = context._context;
      if (!shadow && native.globalAlpha >= 1) {
        drawStack(context);
        return;
      }
      // Drawn into a picture first, then onto the canvas with the shadow and the transparency
      // once: overlapping copies and outlines do not darken each other or their shadow.
      const m = native.getTransform();
      const scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c));
      const shadowX = shadow ? m.a * shadow.offsetX + m.c * shadow.offsetY : 0;
      const shadowY = shadow ? m.b * shadow.offsetX + m.d * shadow.offsetY : 0;
      const blur = shadow ? shadow.blur * scale : 0;
      const corners = [
        new DOMPoint(local.left, local.top),
        new DOMPoint(local.right, local.top),
        new DOMPoint(local.left, local.bottom),
        new DOMPoint(local.right, local.bottom),
      ].map((point) => point.matrixTransform(m));
      // Parts just off the canvas still cast their shadow onto it.
      const margin = Math.abs(shadowX) + Math.abs(shadowY) + blur;
      const x0 = Math.floor(Math.max(-margin, Math.min(...corners.map((point) => point.x))));
      const y0 = Math.floor(Math.max(-margin, Math.min(...corners.map((point) => point.y))));
      const x1 = Math.ceil(
        Math.min(native.canvas.width + margin, Math.max(...corners.map((point) => point.x))),
      );
      const y1 = Math.ceil(
        Math.min(native.canvas.height + margin, Math.max(...corners.map((point) => point.y))),
      );
      if (x1 <= x0 || y1 <= y0) return;
      buffer ??= new SceneCanvas({ width: 1, height: 1, pixelRatio: 1 });
      buffer.setSize(x1 - x0, y1 - y0);
      const picture = buffer.getContext();
      picture.clear();
      picture.save();
      picture.setTransform(m.a, m.b, m.c, m.d, m.e - x0, m.f - y0);
      drawStack(picture);
      picture.restore();
      native.save();
      native.setTransform(1, 0, 0, 1, 0, 0);
      if (shadow) {
        native.shadowColor = shadow.color;
        native.shadowBlur = blur;
        native.shadowOffsetX = shadowX;
        native.shadowOffsetY = shadowY;
      }
      native.drawImage(buffer._canvas, x0, y0);
      native.restore();
    },
  };
}

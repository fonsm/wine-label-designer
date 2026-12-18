import { describe, expect, it } from 'vitest';
import type { TextElement } from '../model/schema';
import { sampleDesign } from '../model/testing/fixtures';
import { elementNode } from './elementNodes';
import {
  EXTRUDE_STEP_PX,
  MAX_EXTRUDE_COPIES,
  extrudeOffsets,
  hasTextEffects,
  textEffectReachMm,
  textEffectsPx,
} from './textEffects';

const PX_PER_MM = 4;

function title(effects: Partial<TextElement['style']> = {}): TextElement {
  const found = sampleDesign().elements.find((element) => element.id === 'title');
  if (found?.type !== 'text') throw new Error('fixture changed');
  return { ...found, style: { ...found.style, ...effects } };
}

const outline = { color: '#ffffff', widthMm: 0.5 };
const shadow = { color: '#00000066', offsetXMm: 1, offsetYMm: 2, blurMm: 0.5 };
const extrude = { color: '#5c2a2a', depthMm: 2, angleDeg: 45 };

describe('hasTextEffects', () => {
  it('is true for a text with any effect, false for one without', () => {
    expect(hasTextEffects(title().style)).toBe(false);
    expect(hasTextEffects(title({ outline }).style)).toBe(true);
    expect(hasTextEffects(title({ shadow }).style)).toBe(true);
    expect(hasTextEffects(title({ extrude }).style)).toBe(true);
  });
});

describe('textEffectReachMm: how far the effects reach out of the text box', () => {
  it('nothing without effects', () => {
    expect(textEffectReachMm(title().style)).toEqual({ left: 0, top: 0, right: 0, bottom: 0 });
  });

  it('an outline on every side', () => {
    expect(textEffectReachMm(title({ outline }).style)).toEqual({
      left: 0.5,
      top: 0.5,
      right: 0.5,
      bottom: 0.5,
    });
  });

  it('a 3D block towards its angle (clockwise from the right), outlined like the letters', () => {
    const down = textEffectReachMm(title({ extrude }).style);
    expect(down.right).toBeCloseTo(Math.SQRT2);
    expect(down.bottom).toBeCloseTo(Math.SQRT2);
    expect(down.left).toBeCloseTo(0);
    expect(down.top).toBeCloseTo(0);
    const left = textEffectReachMm(
      title({ extrude: { ...extrude, angleDeg: 180 }, outline }).style,
    );
    expect(left.left).toBeCloseTo(2.5);
    expect(left.right).toBeCloseTo(0.5);
  });

  it('a shadow: its offset plus its blur, beyond the letters and their block', () => {
    const reach = textEffectReachMm(title({ shadow }).style);
    expect(reach).toEqual({ left: 0, top: 0, right: 1.5, bottom: 2.5 });
    const both = textEffectReachMm(
      title({ outline, shadow: { ...shadow, offsetYMm: 0, blurMm: 0 } }).style,
    );
    expect(both).toEqual({ left: 0.5, top: 0.5, right: 1.5, bottom: 0.5 });
  });
});

describe('textEffectsPx: the effects in pixels', () => {
  it('converts every length from mm, and the block into its offset', () => {
    const px = textEffectsPx(title({ outline, shadow, extrude }).style, PX_PER_MM);
    expect(px.outline).toEqual({ color: '#ffffff', width: 2 });
    expect(px.shadow).toEqual({ color: '#00000066', offsetX: 4, offsetY: 8, blur: 2 });
    expect(px.extrude?.color).toBe('#5c2a2a');
    expect(px.extrude?.dx).toBeCloseTo(8 * Math.SQRT1_2);
    expect(px.extrude?.dy).toBeCloseTo(8 * Math.SQRT1_2);
  });

  it('leaves out the effects a text does not have', () => {
    expect(textEffectsPx(title({ outline }).style, PX_PER_MM)).toEqual({
      outline: { color: '#ffffff', width: 2 },
    });
  });
});

describe('extrudeOffsets: the copies of the letters that make the 3D block', () => {
  it('from the deepest copy forwards, close enough to look solid', () => {
    const offsets = extrudeOffsets(6, 8);
    // 10 px deep: a copy at most every EXTRUDE_STEP_PX.
    expect(offsets).toHaveLength(Math.ceil(10 / EXTRUDE_STEP_PX));
    expect(offsets[0]).toEqual({ x: 6, y: 8 });
    const last = offsets.at(-1);
    expect(Math.hypot(last?.x ?? 0, last?.y ?? 0)).toBeCloseTo(EXTRUDE_STEP_PX);
  });

  it('at most MAX_EXTRUDE_COPIES copies, however deep', () => {
    expect(extrudeOffsets(10_000, 0)).toHaveLength(MAX_EXTRUDE_COPIES);
  });

  it('none for no depth', () => {
    expect(extrudeOffsets(0, 0)).toEqual([]);
  });
});

describe('elementNode for a text with effects', () => {
  it('the same text node, with its effects in pixels and its box', () => {
    const design = sampleDesign();
    const plain = elementNode(title(), design, PX_PER_MM, () => null);
    const node = elementNode(title({ outline, extrude }), design, PX_PER_MM, () => null);
    expect(node).toEqual({
      kind: 'effectText',
      text: plain,
      effects: textEffectsPx(title({ outline, extrude }).style, PX_PER_MM),
      width: title().width * PX_PER_MM,
      height: title().height * PX_PER_MM,
    });
  });

  it('a curved text gets them too', () => {
    const curved = title({ curveDeg: 120, shadow });
    const node = elementNode(curved, sampleDesign(), PX_PER_MM, () => null);
    expect(node?.kind === 'effectText' && node.text.kind).toBe('textPath');
  });
});

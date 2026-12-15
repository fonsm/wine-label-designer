import { describe, expect, it } from 'vitest';
import { TOOLBAR_GAP_PX, textBoundsPx, toolbarSide } from './toolbarPlacement';

describe('textBoundsPx (where a text box is on the canvas, top to bottom)', () => {
  const box = { x: 10, y: 20, width: 60, height: 10, rotation: 0 };

  it('adds the bleed and scales mm to px', () => {
    // pxPerMm 4, bleed 3 mm: top (3 + 20) * 4, bottom (3 + 30) * 4.
    expect(textBoundsPx(box, 4, 3)).toEqual({ top: 92, bottom: 132 });
  });

  it('a rotated box takes the room of its corners', () => {
    const turned = textBoundsPx({ ...box, rotation: 90 }, 4, 3);
    // Turned around its centre (y 25 mm): 60 mm high now, from -5 to 55 mm.
    expect(turned.top).toBeCloseTo((3 - 5) * 4);
    expect(turned.bottom).toBeCloseTo((3 + 55) * 4);
  });
});

describe('toolbarSide (the toolbar floats over the top of the label, unless it hides the text)', () => {
  const area = 500;
  const toolbar = 48;

  it('stays on top while the text is below it', () => {
    expect(toolbarSide({ top: 200, bottom: 240 }, toolbar, area)).toBe('top');
    expect(toolbarSide({ top: toolbar + 2 * TOOLBAR_GAP_PX, bottom: 240 }, toolbar, area)).toBe(
      'top',
    );
  });

  it('moves to the bottom when the text is under it', () => {
    expect(toolbarSide({ top: 30, bottom: 60 }, toolbar, area)).toBe('bottom');
  });

  it('stays on top when the text also fills the bottom (nowhere is free)', () => {
    expect(toolbarSide({ top: 10, bottom: 495 }, toolbar, area)).toBe('top');
  });
});

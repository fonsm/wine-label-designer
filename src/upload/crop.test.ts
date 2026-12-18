// Cutting and turning the shopper's photo for the seal (the owner's decision of 2026-12-07): the
// photo always covers the round cut-out; it can be moved, zoomed (1 to 4 times) and turned
// (−45° to +45°, and in quarter turns).
import { describe, expect, it } from 'vitest';
import {
  CROP_MAX_TURN_DEG,
  CROP_MAX_ZOOM,
  INITIAL_CROP,
  clampCrop,
  cropAngleDeg,
  cropOutputPx,
  cropOutputSize,
  cropScale,
  dragCrop,
  turnQuarter,
} from './crop';

const wide = { width: 400, height: 200 };

describe('cropScale', () => {
  it('at zoom 1 the photo just covers the circle: its shorter side is the diameter', () => {
    expect(cropScale(INITIAL_CROP, wide, 100)).toBe(0.5);
    expect(cropScale({ ...INITIAL_CROP, zoom: 2 }, wide, 100)).toBe(1);
  });
});

describe('clampCrop', () => {
  it('keeps zoom between 1 and the maximum, the fine turn between −45° and +45°', () => {
    const clamped = clampCrop({ ...INITIAL_CROP, zoom: 9, fineDeg: 80 }, wide);
    expect(clamped.zoom).toBe(CROP_MAX_ZOOM);
    expect(clamped.fineDeg).toBe(CROP_MAX_TURN_DEG);
    expect(clampCrop({ ...INITIAL_CROP, zoom: 0.2, fineDeg: -80 }, wide)).toMatchObject({
      zoom: 1,
      fineDeg: -CROP_MAX_TURN_DEG,
    });
  });

  it('never lets the circle leave the photo: at zoom 1 only along the longer side', () => {
    // The circle is 200 photo pixels across: it may move 100 to either side, not up or down.
    expect(clampCrop({ ...INITIAL_CROP, panX: 500, panY: 50 }, wide)).toMatchObject({
      panX: 100,
      panY: 0,
    });
    // Zoomed in twice: the circle is 100 photo pixels across.
    expect(clampCrop({ ...INITIAL_CROP, zoom: 2, panX: -500, panY: 500 }, wide)).toMatchObject({
      panX: -150,
      panY: 50,
    });
  });
});

describe('dragCrop', () => {
  it('moves the photo with the pointer: dragging right shows more of its left side', () => {
    const view = { ...INITIAL_CROP, zoom: 2 };
    // 100 screen px across the circle; at zoom 2 a screen pixel is one photo pixel.
    expect(dragCrop(view, wide, 100, { x: 30, y: 0 })).toMatchObject({ panX: -30, panY: 0 });
  });

  it('follows the turn: on a photo turned a quarter, dragging down moves along its width', () => {
    const view = { ...INITIAL_CROP, zoom: 2, quarterTurns: 1 };
    const moved = dragCrop(view, wide, 100, { x: 0, y: 30 });
    expect(moved.panX).toBeCloseTo(-30, 6);
    expect(moved.panY).toBeCloseTo(0, 6);
  });

  it('stops at the photo’s edge', () => {
    expect(dragCrop(INITIAL_CROP, wide, 100, { x: -1000, y: 0 }).panX).toBe(100);
  });
});

describe('turning', () => {
  it('adds a quarter turn clockwise, round to the start after four', () => {
    let view = INITIAL_CROP;
    for (const expected of [90, 180, 270, 0]) {
      view = turnQuarter(view);
      expect(cropAngleDeg(view)).toBe(expected);
    }
  });

  it('adds the fine turn to the quarter turns', () => {
    expect(cropAngleDeg({ ...INITIAL_CROP, quarterTurns: 1, fineDeg: -10 })).toBe(80);
  });
});

describe('cropOutputPx (the cut photo’s size)', () => {
  it('is the print size of the circle at 300 dpi, if the photo has the pixels for it', () => {
    // 32 mm at 300 dpi: 378 px; the photo shows 1000 pixels across the circle.
    expect(cropOutputPx(INITIAL_CROP, { width: 1000, height: 1000 }, 32)).toEqual({
      px: 378,
      sharp: true,
    });
  });

  it('never more than the photo shows across the circle; then not sharp in print', () => {
    // At zoom 4, 400 pixels become 100 across the circle.
    expect(cropOutputPx({ ...INITIAL_CROP, zoom: 4 }, { width: 400, height: 400 }, 32)).toEqual({
      px: 100,
      sharp: false,
    });
  });
});

describe('a box to fill (a photo spot on the label)', () => {
  const tall = { width: 50, height: 100 };

  /** Whether the photo covers the whole box: each corner of the box lies on the photo. */
  const covers = (view: typeof INITIAL_CROP, photo: typeof wide, box: typeof tall) => {
    const scale = cropScale(view, photo, box);
    const angle = (cropAngleDeg(view) * Math.PI) / 180;
    return [-1, 1].every((sx) =>
      [-1, 1].every((sy) => {
        const x = (sx * box.width) / 2;
        const y = (sy * box.height) / 2;
        const px = view.panX + (x * Math.cos(angle) + y * Math.sin(angle)) / scale;
        const py = view.panY + (-x * Math.sin(angle) + y * Math.cos(angle)) / scale;
        return Math.abs(px) <= photo.width / 2 + 1e-6 && Math.abs(py) <= photo.height / 2 + 1e-6;
      }),
    );
  };

  it('at zoom 1 the photo just covers the box', () => {
    // 200 photo pixels of height for 100 of the box; the width would need only 1/8.
    expect(cropScale(INITIAL_CROP, wide, tall)).toBe(0.5);
    expect(cropScale(INITIAL_CROP, wide, { width: 400, height: 100 })).toBe(1);
  });

  it('a photo turned a quarter covers it with its other side', () => {
    expect(cropScale({ ...INITIAL_CROP, quarterTurns: 1 }, wide, tall)).toBeCloseTo(0.25, 9);
  });

  it('moves only as far as the photo reaches', () => {
    // At scale 0.5 the box is 100 × 200 photo pixels: 150 to either side, not up or down.
    const moved = clampCrop({ ...INITIAL_CROP, panX: 999, panY: 50 }, wide, tall);
    expect(moved.panX).toBe(150);
    expect(moved.panY).toBeCloseTo(0, 9);
    expect(dragCrop(INITIAL_CROP, wide, tall, { x: -10, y: 0 }).panX).toBe(20);
  });

  it('never leaves a corner of the box empty, however the photo is turned, zoomed and moved', () => {
    for (const photo of [wide, { width: 300, height: 900 }])
      for (const quarterTurns of [0, 1, 2, 3])
        for (const fineDeg of [-45, -20, 0, 7, 45])
          for (const zoom of [1, 2.5])
            for (const pan of [-5000, 0, 5000]) {
              const view = { zoom, quarterTurns, fineDeg, panX: pan, panY: -pan };
              expect(covers(clampCrop(view, photo, tall), photo, tall)).toBe(true);
            }
  });

  it("the cut photo has the box's shape, at 300 dpi in print or the photo's own pixels", () => {
    const photo = { width: 4000, height: 3000 };
    // 25.4 × 50.8 mm: 300 × 600 px.
    const box = { width: 25.4, height: 50.8 };
    expect(cropOutputSize(INITIAL_CROP, photo, box)).toEqual({
      width: 300,
      height: 600,
      sharp: true,
    });
    expect(cropOutputSize(INITIAL_CROP, { width: 400, height: 300 }, box)).toEqual({
      width: 150,
      height: 300,
      sharp: false,
    });
  });
});

import { describe, expect, it } from 'vitest';
import { bottleShape } from '../templates/catalog';
import type { AdminBottle } from './api';
import { bottlePicture } from './bottlePicture';

const bottle: AdminBottle = {
  id: 'b1',
  handle: 'riesling',
  name: 'Riesling',
  shape: 'schlegel-750',
  labelSize: { widthMm: 90, heightMm: 110 },
  templateIds: [],
  collar: false,
  collarHeightMm: null,
  collarTemplateIds: [],
  glassColor: null,
  capsuleColor: null,
};

describe('bottlePicture (the small bottle in the "Bottles" tab)', () => {
  const shape = bottleShape('schlegel-750');

  it("has the shop's glass and capsule colours, or the shape's own", () => {
    expect(bottlePicture(bottle)?.bottle).toEqual(shape);
    const painted = { ...bottle, glassColor: '#112233', capsuleColor: '#c9a84c' };
    expect(bottlePicture(painted)?.bottle).toMatchObject({
      id: 'schlegel-750',
      glassColor: '#112233',
      capsuleColor: '#c9a84c',
    });
  });

  it("shows the label at the bottle's label size, as seen from the front", () => {
    const label = bottlePicture(bottle)?.label;
    expect(label?.height).toBe(110);
    // Narrower than printed, as it goes round the glass, and inside the bottle.
    expect(label?.width).toBeLessThan(90);
    expect(label?.width).toBeLessThan(2 * shape.bodyRadiusMm);
    expect((label?.x ?? 0) * -2).toBeCloseTo(label?.width ?? 0, 6);
    // On the straight body, from the top of the bottle.
    const { bottomMm, topMm } = shape.labelZone;
    expect(label?.y).toBeGreaterThanOrEqual(shape.heightMm - topMm);
    expect((label?.y ?? 0) + 110).toBeLessThanOrEqual(shape.heightMm - bottomMm);
  });

  it('never shows a label wider or higher than the bottle can', () => {
    const big = { ...bottle, labelSize: { widthMm: 300, heightMm: 900 } };
    const label = bottlePicture(big)?.label;
    expect(label?.width).toBeLessThanOrEqual(2 * shape.bodyRadiusMm);
    expect(label?.height).toBe(shape.labelZone.topMm - shape.labelZone.bottomMm);
  });

  it('has no label without a label size, and no picture for a shape the app does not know', () => {
    expect(bottlePicture({ ...bottle, labelSize: null })?.label).toBeNull();
    expect(bottlePicture({ ...bottle, shape: 'amphora' })).toBeNull();
  });
});

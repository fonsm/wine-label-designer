// What the small picture of a shop's bottle shows (docs/specs/admin.md, "Bottles"): the shape in
// the shop's colours, and a blank label where the real one goes. Millimetres, from the top.
import { labelWrap } from '../preview/wrap';
import type { BottleShape } from '../templates/bottles';
import type { LabelArea } from '../templates/BottleSilhouette';
import { activeBottles } from '../templates/catalog';
import type { AdminBottle } from './api';

/** Null for a shape the app does not know: no picture is better than another bottle's. */
export function bottlePicture(
  bottle: AdminBottle,
): { bottle: BottleShape; label: LabelArea | null } | null {
  const shape = activeBottles().find((each) => each.id === bottle.shape);
  if (!shape) return null;
  const { glassColor, capsuleColor, labelSize } = bottle;
  return {
    bottle: {
      ...shape,
      glassColor: glassColor ?? shape.glassColor,
      capsuleColor: capsuleColor ?? shape.capsuleColor,
    },
    label: labelSize && labelArea(shape, labelSize),
  };
}

function labelArea(shape: BottleShape, size: NonNullable<AdminBottle['labelSize']>): LabelArea {
  const { thetaLength, heightMm, centerYMm } = labelWrap(size, shape);
  // Seen from the front: at most half of the way round.
  const width = 2 * shape.bodyRadiusMm * Math.sin(Math.min(thetaLength, Math.PI) / 2);
  return {
    x: -width / 2,
    y: shape.heightMm - centerYMm - heightMm / 2,
    width,
    height: heightMm,
  };
}

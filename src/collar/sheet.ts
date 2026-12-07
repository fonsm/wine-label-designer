// The collar sheet (the owner's decisions of 2026-12-07): band and seal as one flat shape, exactly
// as it is printed and cut: a straight strip on a cylindrical neck, a curved band on a cone, with
// the seal's circle on the middle of the front. A collar template is designed on this sheet, in
// real size, and printed as designed; the 3D preview wraps it around the neck.
//
// The sheet's coordinates (mm, y downwards) start at the top-left corner of a box that holds the
// band and the seal's circle, whether or not a template has a seal, so they stay the same when
// the seal is switched on or off.
import type { BottleShape } from '../templates/bottles';
import {
  arcApex,
  collarBand,
  collarPattern,
  patternOutline,
  type CollarPattern,
  type Point,
} from './geometry';
import { outlineWithSeal, sealCentre, sealDiameterMm } from './seal';
import { COLLAR_SAFE_MARGIN_MM } from '../print/geometry';

export interface CollarSheet {
  pattern: CollarPattern;
  /** Where the sheet's 0, 0 lies in the pattern's coordinates (patternOutline). */
  origin: Point;
  widthMm: number;
  heightMm: number;
  /** Where a seal goes on this bottle, in the sheet's coordinates. */
  seal: { centre: Point; diameterMm: number };
  /** The middle of the band's top edge on the front (on a cone, straight below its tip). */
  frontTop: Point;
  /** The cut line (growMm 0) or, grown, the printed area with bleed; in the sheet's coordinates. */
  outline: (withSeal: boolean, growMm: number) => Point[];
  /** The safety margin, COLLAR_SAFE_MARGIN_MM inside the cut. */
  safeOutline: (withSeal: boolean) => Point[];
}

const shift = (points: Point[], by: Point): Point[] =>
  points.map((point) => ({ x: point.x - by.x, y: point.y - by.y }));

/** The bottle's collar sheet, or null without a collar. */
export function collarSheet(bottle: BottleShape): CollarSheet | null {
  const band = collarBand(bottle);
  if (!band) return null;
  const pattern = collarPattern(band);
  const diameterMm = sealDiameterMm(bottle);
  const centre = sealCentre(pattern);
  const radius = diameterMm / 2;
  const bandOutline = patternOutline(pattern, 0);
  const xs = [...bandOutline.map((point) => point.x), centre.x - radius, centre.x + radius];
  const ys = [...bandOutline.map((point) => point.y), centre.y - radius, centre.y + radius];
  const origin = { x: Math.min(...xs), y: Math.min(...ys) };
  const top =
    pattern.kind === 'strip'
      ? { x: pattern.widthMm / 2, y: 0 }
      : { x: arcApex(pattern).x, y: arcApex(pattern).y + pattern.innerRadiusMm };
  const outline = (withSeal: boolean, growMm: number) =>
    shift(
      withSeal && diameterMm > 0
        ? outlineWithSeal(pattern, growMm, diameterMm)
        : patternOutline(pattern, growMm),
      origin,
    );
  return {
    pattern,
    origin,
    widthMm: Math.max(...xs) - origin.x,
    heightMm: Math.max(...ys) - origin.y,
    seal: { centre: { x: centre.x - origin.x, y: centre.y - origin.y }, diameterMm },
    frontTop: { x: top.x - origin.x, y: top.y - origin.y },
    outline,
    safeOutline: (withSeal) => outline(withSeal, -COLLAR_SAFE_MARGIN_MM),
  };
}

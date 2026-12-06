// The collar's seal (the owner's decisions of 2026-12-06): a round medallion hanging from the
// middle of the band's front, twice the collar's height across, its top at the band's middle.
// Band and seal are cut out as one piece: the outline is the band's, with its lower edge replaced
// by the seal's circle where they overlap. The seal lies flat, so it is drawn straight (not bent),
// on a strip and on a ring segment alike.
import type { CollarTemplate, Design } from '../model/schema';
import type { BottleShape } from '../templates/bottles';
import { arcApex, patternOutline, type CollarPattern, type Point } from './geometry';

/** Points on the seal's circle in the outline: smooth at print sizes. */
const CIRCLE_STEPS = 96;

/** The seal's diameter on this bottle: twice its collar's height; 0 without a collar. */
export function sealDiameterMm(bottle: BottleShape): number {
  if (!bottle.collar) return 0;
  return Math.round(2 * bottle.collar.heightMm * 10) / 10;
}

/**
 * The seal's centre in the pattern's coordinates (patternOutline): below the middle of the front
 * (the middle of a strip; straight down from a ring segment's cone tip), its top at the band's
 * middle.
 */
export function sealCentre(pattern: CollarPattern, diameterMm: number): Point {
  const radius = diameterMm / 2;
  if (pattern.kind === 'strip') {
    return { x: pattern.widthMm / 2, y: pattern.heightMm / 2 + radius };
  }
  const apex = arcApex(pattern);
  const middle = (pattern.outerRadiusMm + pattern.innerRadiusMm) / 2;
  return { x: apex.x, y: apex.y + middle + radius };
}

/** The band's outline with the seal (grown by `growMm` for the bleed, like patternOutline). */
export function outlineWithSeal(
  pattern: CollarPattern,
  growMm: number,
  diameterMm: number,
): Point[] {
  return unionWithCircle(
    patternOutline(pattern, growMm),
    sealCentre(pattern, diameterMm),
    diameterMm / 2 + growMm,
    CIRCLE_STEPS,
  );
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Where the segment a→b crosses the circle, as fractions of the way along it (0 < t ≤ 1). */
function crossings(a: Point, b: Point, centre: Point, radius: number): number[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const fx = a.x - centre.x;
  const fy = a.y - centre.y;
  const qa = dx * dx + dy * dy;
  const qb = 2 * (fx * dx + fy * dy);
  const qc = fx * fx + fy * fy - radius * radius;
  const discriminant = qb * qb - 4 * qa * qc;
  // A segment that only touches the circle does not cross it.
  if (qa === 0 || discriminant <= 0) return [];
  const root = Math.sqrt(discriminant);
  return [(-qb - root) / (2 * qa), (-qb + root) / (2 * qa)].filter((t) => t > 0 && t <= 1);
}

/** Whether a point lies inside a closed polygon (even-odd rule). */
function insidePolygon(point: Point, polygon: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i] as Point;
    const b = polygon[j] as Point;
    if (
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * The outline of a polygon joined with a circle: where the outline runs inside the circle, it is
 * replaced by the circle's arc around the outside. Unchanged if the circle does not cross it.
 */
export function unionWithCircle(
  polygon: Point[],
  centre: Point,
  radius: number,
  steps: number,
): Point[] {
  // Start at a corner outside the circle.
  const start = polygon.findIndex((point) => distance(point, centre) >= radius);
  if (start < 0) return polygon;
  const ring = [...polygon.slice(start), ...polygon.slice(0, start)];
  const angleOf = (point: Point) => Math.atan2(point.y - centre.y, point.x - centre.x);
  const arc = (from: Point, to: Point): Point[] => {
    const a = angleOf(from);
    let sweep = angleOf(to) - a;
    if (sweep <= 0) sweep += 2 * Math.PI;
    // Of the two ways round, the one outside the polygon.
    const middle = a + sweep / 2;
    const probe = {
      x: centre.x + radius * Math.cos(middle),
      y: centre.y + radius * Math.sin(middle),
    };
    if (insidePolygon(probe, polygon)) sweep -= 2 * Math.PI;
    const count = Math.max(2, Math.ceil((steps * Math.abs(sweep)) / (2 * Math.PI)));
    const points: Point[] = [];
    for (let i = 1; i < count; i++) {
      const angle = a + (sweep * i) / count;
      points.push({
        x: centre.x + radius * Math.cos(angle),
        y: centre.y + radius * Math.sin(angle),
      });
    }
    return points;
  };

  const result: Point[] = [];
  let entry: Point | null = null;
  ring.forEach((a, index) => {
    const b = ring[(index + 1) % ring.length] as Point;
    if (!entry) result.push(a);
    for (const t of crossings(a, b, centre, radius)) {
      const point = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
      if (!entry) {
        entry = point;
        result.push(point);
      } else {
        result.push(...arc(entry, point), point);
        entry = null;
      }
    }
  });
  return result;
}

/** Everything a collar template draws: the band's elements, then the seal's. */
export function collarTemplateElements(template: CollarTemplate): CollarTemplate['elements'] {
  return [...template.elements, ...(template.seal?.elements ?? [])];
}

/** The shopper's photo in the chosen template's seal (a data URL), if it has a photo spot and one. */
export function sealPhotoUrl(design: Design): string | null {
  const { template, sealPhoto } = design.collar;
  if (!template?.seal?.photo || sealPhoto === undefined) return null;
  return design.assets[sealPhoto]?.dataUrl ?? null;
}

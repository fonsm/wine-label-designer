// The collar's seal (the owner's decisions of 2026-12-06): a round medallion on the middle of the
// band's front, twice the collar's height across, the band running through its middle (so it
// reaches half a band height above and below the band). Band and seal are cut out as one piece:
// the outline is the band's, with its edges replaced by the seal's circle where they overlap. The seal lies flat, so it is drawn straight (not bent),
// on a strip and on a ring segment alike.
import type { Design } from '../model/schema';
import type { BottleShape } from '../templates/bottles';
import { arcApex, patternOutline, type CollarPattern, type Point } from './geometry';
import { SEAL_PHOTO_FRAME_MM } from '../print/geometry';

/** Points on the seal's circle in the outline: smooth at print sizes. */
const CIRCLE_STEPS = 96;
/** Points checked along each way round the circle (see unionWithCircle). */
const PROBES = 16;

/** The shopper's photo in a seal of this diameter: inside its frame (SEAL_PHOTO_FRAME_MM). */
export function sealPhotoDiameterMm(sealDiameterMm: number): number {
  return Math.max(0, sealDiameterMm - 2 * SEAL_PHOTO_FRAME_MM);
}

/** The seal's diameter on this bottle: twice its collar's height; 0 without a collar. */
export function sealDiameterMm(bottle: BottleShape): number {
  if (!bottle.collar) return 0;
  return Math.round(2 * bottle.collar.heightMm * 10) / 10;
}

/**
 * The seal's centre in the pattern's coordinates (patternOutline): on the middle of the front
 * (the middle of a strip; straight down from a ring segment's cone tip), on the band's centre
 * line.
 */
export function sealCentre(pattern: CollarPattern): Point {
  if (pattern.kind === 'strip') {
    return { x: pattern.widthMm / 2, y: pattern.heightMm / 2 };
  }
  const apex = arcApex(pattern);
  const middle = (pattern.outerRadiusMm + pattern.innerRadiusMm) / 2;
  return { x: apex.x, y: apex.y + middle };
}

/** The band's outline with the seal (grown by `growMm` for the bleed, like patternOutline). */
export function outlineWithSeal(
  pattern: CollarPattern,
  growMm: number,
  diameterMm: number,
): Point[] {
  return unionWithCircle(
    patternOutline(pattern, growMm),
    sealCentre(pattern),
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
    // Of the two ways round, the one outside the polygon: the one with fewer of its points
    // inside. (One middle point is not enough: when the circle crosses two edges, both ways
    // can have their middle outside, while the wrong one runs through the polygon.)
    const insideCount = (way: number) => {
      let count = 0;
      for (let i = 1; i < PROBES; i++) {
        const angle = a + (way * i) / PROBES;
        const probe = {
          x: centre.x + radius * Math.cos(angle),
          y: centre.y + radius * Math.sin(angle),
        };
        if (insidePolygon(probe, polygon)) count++;
      }
      return count;
    };
    if (insideCount(sweep - 2 * Math.PI) < insideCount(sweep)) sweep -= 2 * Math.PI;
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

/** The shopper's photo in the chosen template's seal (a data URL), if it has a photo spot and one. */
export function sealPhotoUrl(design: Design): string | null {
  const { template, sealPhoto } = design.collar;
  if (!template?.seal?.photo || sealPhoto === undefined) return null;
  return design.assets[sealPhoto]?.dataUrl ?? null;
}

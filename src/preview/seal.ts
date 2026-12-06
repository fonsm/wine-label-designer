// The collar's seal on the 3D bottle (the owner's decisions of 2026-12-06): a patch on the
// bottle's surface, a square of the seal's diameter, centred on the band's middle on the front
// (+z, where the band's picture is centred). Across, it wraps around the bottle; down, it
// follows the profile (the shoulder too), as the paper would. Its picture is the seal on its
// circle, transparent outside it.
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { collarBand } from '../collar/geometry';
import { radiusAt, type BottleShape } from '../templates/bottles';

/**
 * A point on the bottle's outer surface: `distanceMm` down its profile from height `fromY` (up
 * for a negative distance).
 */
export function pointBelow(
  bottle: Pick<BottleShape, 'profile'>,
  fromY: number,
  distanceMm: number,
): { r: number; y: number } {
  let current = { r: radiusAt(bottle, fromY), y: fromY };
  let left = Math.abs(distanceMm);
  // The profile runs from the bottom centre up: its points below `fromY` downwards, or (up)
  // those above it upwards.
  const path =
    distanceMm >= 0
      ? bottle.profile.filter((point) => point.y < fromY).reverse()
      : bottle.profile.filter((point) => point.y > fromY);
  for (const next of path) {
    const length = Math.hypot(next.r - current.r, next.y - current.y);
    if (length >= left) {
      const share = length === 0 ? 0 : left / length;
      return {
        r: current.r + (next.r - current.r) * share,
        y: current.y + (next.y - current.y) * share,
      };
    }
    left -= length;
    current = next;
  }
  return current;
}

/**
 * The seal's surface: (segments + 1)² points, rows from its top to its bottom, `offsetMm` off
 * the glass. Texture: u left to right, v from 1 (top) to 0 (bottom), like the band's.
 */
export function sealGeometry(
  bottle: BottleShape,
  diameterMm: number,
  offsetMm: number,
  segments = 32,
): BufferGeometry {
  const band = collarBand(bottle);
  const middle = band ? (band.topMm + band.bottomMm) / 2 : 0;
  const radius = diameterMm / 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let row = 0; row <= segments; row++) {
    // From half the diameter above the band's middle to half below.
    const down = -radius + (diameterMm * row) / segments;
    const point = pointBelow(bottle, middle, down);
    const around = point.r + offsetMm;
    for (let column = 0; column <= segments; column++) {
      const across = -radius + (diameterMm * column) / segments;
      const angle = across / around;
      positions.push(around * Math.sin(angle), point.y, around * Math.cos(angle));
      uvs.push(column / segments, 1 - row / segments);
    }
  }
  const indices: number[] = [];
  const width = segments + 1;
  for (let row = 0; row < segments; row++) {
    for (let column = 0; column < segments; column++) {
      const a = row * width + column;
      const b = a + 1;
      const c = a + width;
      const d = c + 1;
      // Facing outwards (towards +z on the front).
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

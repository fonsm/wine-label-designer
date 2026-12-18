// A photo's outline (schema version 11, `style.clip`): the path it is cut to, in its box of
// width × height (y down, from the top-left corner). The same path cuts it in the editor, the
// 3D preview and the PDF (src/export/pdf.ts).
import type { ImageElement } from '../model/schema';

export type PhotoClip = NonNullable<ImageElement['style']['clip']>;

export type PathCommand =
  | ['M', number, number]
  | ['L', number, number]
  | ['C', number, number, number, number, number, number]
  | ['Z'];

/** Rounded corners: their radius as a share of the box's shorter side. */
export const ROUNDED_CORNER_SHARE = 0.15;

/** How far a Bézier curve's control points lie along a quarter ellipse (its usual value). */
const KAPPA = 0.5522847498;

/** The outline's path, or null for a plain box (a rectangle, or no outline). */
export function clipPath(
  clip: PhotoClip | undefined,
  width: number,
  height: number,
): PathCommand[] | null {
  const w = width;
  const h = height;
  switch (clip) {
    case undefined:
    case 'rect':
      return null;
    case 'rounded': {
      const r = ROUNDED_CORNER_SHARE * Math.min(w, h);
      const k = KAPPA * r;
      return [
        ['M', r, 0],
        ['L', w - r, 0],
        ['C', w - r + k, 0, w, r - k, w, r],
        ['L', w, h - r],
        ['C', w, h - r + k, w - r + k, h, w - r, h],
        ['L', r, h],
        ['C', r - k, h, 0, h - r + k, 0, h - r],
        ['L', 0, r],
        ['C', 0, r - k, r - k, 0, r, 0],
        ['Z'],
      ];
    }
    case 'ellipse': {
      const rx = w / 2;
      const ry = h / 2;
      const kx = KAPPA * rx;
      const ky = KAPPA * ry;
      return [
        ['M', rx, 0],
        ['C', rx + kx, 0, w, ry - ky, w, ry],
        ['C', w, ry + ky, rx + kx, h, rx, h],
        ['C', rx - kx, h, 0, ry + ky, 0, ry],
        ['C', 0, ry - ky, rx - kx, 0, rx, 0],
        ['Z'],
      ];
    }
    case 'arch': {
      // A round top, half as high as the box is wide (at most the box's height).
      const rx = w / 2;
      const ry = Math.min(w / 2, h);
      const kx = KAPPA * rx;
      const ky = KAPPA * ry;
      return [
        ['M', 0, h],
        ['L', 0, ry],
        ['C', 0, ry - ky, rx - kx, 0, rx, 0],
        ['C', rx + kx, 0, w, ry - ky, w, ry],
        ['L', w, h],
        ['Z'],
      ];
    }
  }
}

/** The parts of a canvas context (or Konva's) a path needs. */
interface PathContext {
  moveTo: (x: number, y: number) => void;
  lineTo: (x: number, y: number) => void;
  bezierCurveTo: (
    cp1x: number,
    cp1y: number,
    cp2x: number,
    cp2y: number,
    x: number,
    y: number,
  ) => void;
  closePath: () => void;
}

/** Draws the path's commands on a context (to cut, fill or stroke it). */
export function tracePath(context: PathContext, path: readonly PathCommand[]): void {
  for (const command of path) {
    switch (command[0]) {
      case 'M':
        context.moveTo(command[1], command[2]);
        break;
      case 'L':
        context.lineTo(command[1], command[2]);
        break;
      case 'C':
        context.bezierCurveTo(
          command[1],
          command[2],
          command[3],
          command[4],
          command[5],
          command[6],
        );
        break;
      case 'Z':
        context.closePath();
        break;
    }
  }
}

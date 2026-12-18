import { describe, expect, it } from 'vitest';
import { ROUNDED_CORNER_SHARE, clipPath, tracePath, type PathCommand } from './clip';

/** Every point a path goes through (the ends of its lines and curves). */
function points(path: PathCommand[]): [number, number][] {
  return path.flatMap((command): [number, number][] => {
    switch (command[0]) {
      case 'M':
      case 'L':
        return [[command[1], command[2]]];
      case 'C':
        return [[command[5], command[6]]];
      case 'Z':
        return [];
    }
  });
}

function bounds(path: PathCommand[]) {
  const xs = points(path).map((point) => point[0]);
  const ys = points(path).map((point) => point[1]);
  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
  };
}

describe("clipPath: a photo's outline in its box (y down)", () => {
  it('none for a rectangle, or without an outline: the photo fills its box as before', () => {
    expect(clipPath(undefined, 40, 60)).toBeNull();
    expect(clipPath('rect', 40, 60)).toBeNull();
  });

  it.each(['rounded', 'ellipse', 'arch'] as const)(
    '%s: closed, and touching all four sides',
    (clip) => {
      const path = clipPath(clip, 40, 60);
      if (!path) throw new Error('expected a path');
      expect(path[0]?.[0]).toBe('M');
      expect(path.at(-1)).toEqual(['Z']);
      expect(bounds(path)).toEqual({ left: 0, top: 0, right: 40, bottom: 60 });
    },
  );

  it('rounded: corners of a share of the shorter side', () => {
    const path = clipPath('rounded', 40, 60) ?? [];
    const radius = ROUNDED_CORNER_SHARE * 40;
    expect(points(path)).toContainEqual([radius, 0]);
    expect(points(path)).toContainEqual([40, 60 - radius]);
  });

  it('ellipse: through the middle of each side', () => {
    const path = clipPath('ellipse', 40, 60) ?? [];
    expect(points(path)).toEqual(
      expect.arrayContaining([
        [20, 0],
        [40, 30],
        [20, 60],
        [0, 30],
      ]),
    );
  });

  it('arch: a round top (half as high as wide) on straight sides', () => {
    const path = clipPath('arch', 40, 60) ?? [];
    expect(points(path)).toEqual([
      [0, 60],
      [0, 20],
      [20, 0],
      [40, 20],
      [40, 60],
    ]);
    // A low box: the top is as high as the box.
    expect(points(clipPath('arch', 40, 10) ?? [])).toContainEqual([0, 10]);
  });
});

describe('tracePath', () => {
  it('draws the commands on a canvas-like context', () => {
    const calls: string[] = [];
    const context = {
      moveTo: (x: number, y: number) => calls.push(`M ${String(x)} ${String(y)}`),
      lineTo: (x: number, y: number) => calls.push(`L ${String(x)} ${String(y)}`),
      bezierCurveTo: (...args: number[]) => calls.push(`C ${args.join(' ')}`),
      closePath: () => calls.push('Z'),
    };
    tracePath(context, [['M', 0, 1], ['L', 2, 3], ['C', 1, 2, 3, 4, 5, 6], ['Z']]);
    expect(calls).toEqual(['M 0 1', 'L 2 3', 'C 1 2 3 4 5 6', 'Z']);
  });
});

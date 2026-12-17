import { describe, expect, it } from 'vitest';
import { EXPORT_DPI, mmToPx } from '../print/geometry';
import {
  DRAWING_DETAILS,
  DRAWING_MAX_LINE_SHARE,
  DRAWING_MIN_LINE_SHARE,
  judgeDrawing,
  makeDrawing,
  printPixelSize,
  recolourDrawing,
  type RgbaImage,
} from './filter';

const WHITE = [255, 255, 255, 255] as const;
const BLACK_RGBA = [0, 0, 0, 255] as const;

function blank(width: number, height: number, rgba: readonly number[] = WHITE): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set(rgba, i);
  return { width, height, data };
}

function setPixel(image: RgbaImage, x: number, y: number, rgba: readonly number[]): void {
  image.data.set(rgba, (y * image.width + x) * 4);
}

function fillRect(
  image: RgbaImage,
  left: number,
  top: number,
  width: number,
  height: number,
  rgba: readonly number[],
): void {
  for (let y = top; y < top + height; y++)
    for (let x = left; x < left + width; x++) setPixel(image, x, y, rgba);
}

const alphaAt = (image: RgbaImage, x: number, y: number): number =>
  image.data[(y * image.width + x) * 4 + 3] ?? 0;

function lineCount(image: RgbaImage): number {
  let count = 0;
  for (let i = 3; i < image.data.length; i += 4) if ((image.data[i] ?? 0) >= 128) count++;
  return count;
}

/** A repeatable "photo": soft gradients, shapes of different contrast and fine seeded noise. */
function busyPhoto(width = 160, height = 160): RgbaImage {
  const image = blank(width, height);
  let seed = 42;
  const random = (): number => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const base = 120 + 60 * Math.sin(x / 17) * Math.cos(y / 23);
      const grey = Math.round(base + (random() - 0.5) * 50);
      setPixel(image, x, y, [grey, grey, grey, 255]);
    }
  for (let i = 0; i < 25; i++) {
    const grey = Math.round(random() * 255);
    const size = 4 + Math.round(random() * 20);
    fillRect(
      image,
      Math.floor(random() * (width - size)),
      Math.floor(random() * (height - size)),
      size,
      size,
      [grey, grey, grey, 255],
    );
  }
  return image;
}

describe('makeDrawing', () => {
  it('keeps the size of the photo', () => {
    const drawing = makeDrawing(busyPhoto(120, 90));
    expect(drawing.width).toBe(120);
    expect(drawing.height).toBe(90);
    expect(drawing.data.length).toBe(120 * 90 * 4);
  });

  it('draws the outline of a dark shape, not its inside or the background', () => {
    const photo = blank(100, 100);
    fillRect(photo, 30, 30, 40, 40, [0, 0, 0, 255]);
    const drawing = makeDrawing(photo);
    expect(alphaAt(drawing, 31, 50)).toBeGreaterThanOrEqual(128); // just inside the left edge
    expect(alphaAt(drawing, 50, 31)).toBeGreaterThanOrEqual(128); // just inside the top edge
    expect(alphaAt(drawing, 50, 50)).toBe(0); // the middle of the shape
    expect(alphaAt(drawing, 10, 10)).toBe(0); // the background
    expect(alphaAt(drawing, 90, 90)).toBe(0);
  });

  it('gives a transparent drawing for a flat photo', () => {
    expect(lineCount(makeDrawing(blank(60, 60, [90, 120, 150, 255])))).toBe(0);
  });

  it('uses only the line colour; everything else is transparent', () => {
    const colour = { r: 120, g: 20, b: 40 };
    const drawing = makeDrawing(busyPhoto(), 'medium', colour);
    let lines = 0;
    for (let i = 0; i < drawing.data.length; i += 4) {
      if (drawing.data[i + 3] === 0) continue;
      lines++;
      expect([drawing.data[i], drawing.data[i + 1], drawing.data[i + 2]]).toEqual([120, 20, 40]);
    }
    expect(lines).toBeGreaterThan(0);
  });

  it('gives the same drawing for the same photo', () => {
    expect(makeDrawing(busyPhoto())).toEqual(makeDrawing(busyPhoto()));
  });

  it('draws more lines for more detail', () => {
    const photo = busyPhoto();
    const counts = DRAWING_DETAILS.map((detail) => lineCount(makeDrawing(photo, detail)));
    expect(DRAWING_DETAILS).toEqual(['less', 'medium', 'more']);
    expect(counts[0]).toBeLessThan(counts[1] ?? 0);
    expect(counts[1]).toBeLessThan(counts[2] ?? 0);
  });

  it('keeps transparent parts of the photo transparent', () => {
    const logo = blank(80, 80, [0, 0, 0, 0]);
    fillRect(logo, 20, 20, 40, 40, [200, 30, 30, 255]);
    const drawing = makeDrawing(logo);
    for (let y = 0; y < 80; y++)
      for (let x = 0; x < 80; x++)
        if (x < 20 || x >= 60 || y < 20 || y >= 60) expect(alphaAt(drawing, x, y)).toBe(0);
    expect(lineCount(drawing)).toBeGreaterThan(0); // the logo's outline is drawn
  });

  it('removes tiny specks', () => {
    const photo = blank(60, 60);
    setPixel(photo, 30, 30, [0, 0, 0, 255]);
    expect(lineCount(makeDrawing(photo))).toBe(0);
  });

  it('finds the lines of a dark, low-contrast photo', () => {
    const photo = blank(100, 100, [20, 20, 20, 255]);
    fillRect(photo, 30, 30, 40, 40, [45, 45, 45, 255]);
    expect(lineCount(makeDrawing(photo))).toBeGreaterThan(0);
  });
});

describe('judgeDrawing', () => {
  it('passes a drawing with a normal amount of lines', () => {
    const photo = blank(100, 100);
    fillRect(photo, 30, 30, 40, 40, [0, 0, 0, 255]);
    expect(judgeDrawing(makeDrawing(photo))).toBe('ok');
  });

  it('finds an almost empty drawing', () => {
    const drawing = blank(100, 100, [0, 0, 0, 0]);
    fillRect(drawing, 0, 0, 1, Math.floor(100 * 100 * DRAWING_MIN_LINE_SHARE) - 1, BLACK_RGBA);
    expect(judgeDrawing(drawing)).toBe('empty');
  });

  it('finds an almost black drawing', () => {
    const drawing = blank(100, 100, [0, 0, 0, 0]);
    fillRect(drawing, 0, 0, 100, Math.ceil(100 * DRAWING_MAX_LINE_SHARE) + 1, BLACK_RGBA);
    expect(judgeDrawing(drawing)).toBe('dark');
  });
});

describe('recolourDrawing', () => {
  it('changes the colour of the lines and keeps their shape', () => {
    const drawing = makeDrawing(busyPhoto());
    const red = recolourDrawing(drawing, { r: 200, g: 0, b: 0 });
    for (let i = 0; i < drawing.data.length; i += 4) {
      expect(red.data[i + 3]).toBe(drawing.data[i + 3]);
      if ((red.data[i + 3] ?? 0) > 0) expect(red.data[i]).toBe(200);
    }
  });
});

describe('printPixelSize', () => {
  it('scales a large photo down to its printed size at the export resolution', () => {
    const size = printPixelSize({ width: 4000, height: 3000 }, { widthMm: 60, heightMm: 40 });
    // Covers the printed frame (cropping keeps the aspect ratio) and no more.
    expect(size.width).toBeGreaterThanOrEqual(mmToPx(60, EXPORT_DPI));
    expect(size.height).toBeGreaterThanOrEqual(mmToPx(40, EXPORT_DPI));
    expect(
      Math.min(size.width - mmToPx(60, EXPORT_DPI), size.height - mmToPx(40, EXPORT_DPI)),
    ).toBe(0);
    expect(size.width / size.height).toBeCloseTo(4000 / 3000, 2);
  });

  it('never scales a small photo up', () => {
    expect(printPixelSize({ width: 300, height: 200 }, { widthMm: 90, heightMm: 60 })).toEqual({
      width: 300,
      height: 200,
    });
  });
});

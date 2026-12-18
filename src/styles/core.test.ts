import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { EXPORT_DPI, mmToPx } from '../print/geometry';
import {
  STYLE_MAX_SIDE_PHONE_PX,
  STYLE_MAX_SIDE_PX,
  createLatestGate,
  fromDrawingOutput,
  fromModelOutput,
  padForModel,
  styleWithModel,
  readStyleFile,
  sha256Hex,
  toDrawingInput,
  toModelInput,
  workingSize,
  StyleFileError,
} from './core';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

describe('sha256Hex', () => {
  it('gives the SHA-256 of the bytes as lower-case hex', async () => {
    expect(await sha256Hex(bytes('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('readStyleFile', () => {
  const content = bytes('model bytes');
  // Copies the bytes: a Node Buffer (gzipSync) can be a view into a larger shared buffer.
  const okResponse = (body: Uint8Array): Response => new Response(Uint8Array.from(body).buffer);

  it('loads a file without credentials and accepts it when its hash matches', async () => {
    const calls: [string, RequestInit | undefined][] = [];
    const fetcher = (url: string, init?: RequestInit): Promise<Response> => {
      calls.push([url, init]);
      return Promise.resolve(okResponse(content));
    };
    const file = await readStyleFile(
      'https://cdn.example/udnie.onnx',
      { sha256: await sha256Hex(content) },
      fetcher,
    );
    expect(file).toEqual(content);
    expect(calls).toEqual([
      ['https://cdn.example/udnie.onnx', { credentials: 'omit', method: 'GET' }],
    ]);
  });

  it('unpacks a gzipped file and checks the hash of the unpacked bytes', async () => {
    const fetcher = (): Promise<Response> => Promise.resolve(okResponse(gzipSync(content)));
    const file = await readStyleFile(
      'runtime.wasm.gz',
      { sha256: await sha256Hex(content), gzip: true },
      fetcher,
    );
    expect(file).toEqual(content);
  });

  it('takes a gzipped file the server already unpacked (sent with Content-Encoding: gzip)', async () => {
    // The browser unpacks such a response before the app sees it.
    const fetcher = (): Promise<Response> => Promise.resolve(okResponse(content));
    const file = await readStyleFile(
      'runtime.wasm.gz',
      { sha256: await sha256Hex(content), gzip: true },
      fetcher,
    );
    expect(file).toEqual(content);
  });

  it('refuses a file whose hash does not match', async () => {
    const fetcher = (): Promise<Response> => Promise.resolve(okResponse(bytes('replaced')));
    await expect(
      readStyleFile('udnie.onnx', { sha256: await sha256Hex(content) }, fetcher),
    ).rejects.toBeInstanceOf(StyleFileError);
  });

  it('refuses a file that does not load', async () => {
    const fetcher = (): Promise<Response> =>
      Promise.resolve(new Response('missing', { status: 404 }));
    await expect(
      readStyleFile('udnie.onnx', { sha256: await sha256Hex(content) }, fetcher),
    ).rejects.toBeInstanceOf(StyleFileError);
  });
});

describe('workingSize', () => {
  it('is the printed size at the export resolution, keeping the aspect ratio', () => {
    // A 40 × 30 mm photo frame needs 473 × 355 px at 300 dpi.
    const size = workingSize({ width: 4000, height: 3000 }, { widthMm: 40, heightMm: 30 });
    expect(size.width).toBe(mmToPx(40, EXPORT_DPI));
    expect(size.width / size.height).toBeCloseTo(4000 / 3000, 2);
  });

  it(`is never more than ${String(STYLE_MAX_SIDE_PX)} px on the long side`, () => {
    const size = workingSize({ width: 6000, height: 4000 }, { widthMm: 120, heightMm: 80 });
    expect(Math.max(size.width, size.height)).toBe(STYLE_MAX_SIDE_PX);
    expect(size.width / size.height).toBeCloseTo(1.5, 2);
  });

  it(`is at most ${String(STYLE_MAX_SIDE_PHONE_PX)} px with the limit for phones`, () => {
    const size = workingSize(
      { width: 3456, height: 4608 },
      { widthMm: 80, heightMm: 106.7 },
      STYLE_MAX_SIDE_PHONE_PX,
    );
    expect(size).toEqual({ width: 576, height: 768 });
  });

  it('never enlarges a small photo', () => {
    expect(workingSize({ width: 200, height: 150 }, { widthMm: 90, heightMm: 60 })).toEqual({
      width: 200,
      height: 150,
    });
  });
});

describe('model input and output', () => {
  const image = {
    width: 2,
    height: 1,
    data: new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 0]),
  };

  it('turns RGBA pixels into planar RGB values 0..255', () => {
    expect(Array.from(toModelInput(image))).toEqual([10, 40, 20, 50, 30, 60]);
  });

  it('turns the output back into pixels, clamped to 0..255, keeping the photo’s transparency', () => {
    const output = new Float32Array([-5, 300, 100, 101.6, 7, 8]);
    const result = fromModelOutput(output, image);
    expect(result.width).toBe(2);
    expect(result.height).toBe(1);
    expect(Array.from(result.data)).toEqual([0, 100, 7, 255, 255, 102, 8, 0]);
  });

  it('pads a photo to sides that are a multiple of 4, repeating its edge pixels', () => {
    // 3 × 1: red, green, blue.
    const photo = {
      width: 3,
      height: 1,
      data: new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 128]),
    };
    const padded = padForModel(photo);
    expect([padded.width, padded.height]).toEqual([4, 4]);
    const pixel = (x: number, y: number) =>
      Array.from(padded.data.subarray((y * 4 + x) * 4, (y * 4 + x) * 4 + 4));
    expect(pixel(0, 0)).toEqual([255, 0, 0, 255]);
    expect(pixel(2, 0)).toEqual([0, 0, 255, 128]);
    expect(pixel(3, 0)).toEqual([0, 0, 255, 128]);
    expect(pixel(1, 3)).toEqual([0, 255, 0, 255]);
    // Already a multiple of 4: the same pixels.
    const square = { width: 4, height: 4, data: new Uint8ClampedArray(64).fill(9) };
    expect(padForModel(square)).toBe(square);
  });

  it('reads the output at the size the model returned, cut to the photo', () => {
    // The photo is 3 × 1; the model returned 4 × 2 (planes R, G, B of 8 values each).
    const photo = { width: 3, height: 1, data: new Uint8ClampedArray(12).fill(255) };
    const plane = (base: number) => [base, base + 1, base + 2, 99, 99, 99, 99, 99];
    const output = new Float32Array([...plane(10), ...plane(20), ...plane(30)]);
    const result = fromModelOutput(output, photo, { width: 4, height: 2 });
    expect([result.width, result.height]).toEqual([3, 1]);
    expect(Array.from(result.data)).toEqual([10, 20, 30, 255, 11, 21, 31, 255, 12, 22, 32, 255]);
  });
});

describe('drawing styles: input and output (Sketch, Ink)', () => {
  it('gives the model RGB values 0..1, with transparent parts on white paper', () => {
    const photo = {
      width: 3,
      height: 1,
      // Opaque, fully transparent (black underneath), half transparent black.
      data: new Uint8ClampedArray([255, 51, 0, 255, 0, 0, 0, 0, 0, 0, 0, 127.5]),
    };
    const input = Array.from(toDrawingInput(photo));
    const half = 1 - 128 / 255;
    [1, 1, half, 0.2, 1, half, 0, 1, half].forEach((value, index) => {
      expect(input[index]).toBeCloseTo(value, 5);
    });
  });

  it('turns the grey output into black lines on a transparent background', () => {
    // 4 × 1 returned for a 3 × 1 photo: paper (almost white), full ink, half ink.
    const photo = { width: 3, height: 1, data: new Uint8ClampedArray(12).fill(255) };
    const drawing = fromDrawingOutput(new Float32Array([0.93, 0.1, 0.59, 0]), photo, {
      width: 4,
      height: 1,
    });
    expect([drawing.width, drawing.height]).toEqual([3, 1]);
    expect(Array.from(drawing.data)).toEqual([0, 0, 0, 0, 0, 0, 0, 255, 0, 0, 0, 132]);
  });

  it('keeps transparent parts of the photo transparent', () => {
    const photo = { width: 2, height: 1, data: new Uint8ClampedArray([9, 9, 9, 0, 9, 9, 9, 128]) };
    const drawing = fromDrawingOutput(new Float32Array([0, 0]), photo);
    expect([drawing.data[3], drawing.data[7]]).toEqual([0, 128]);
  });
});

describe('styleWithModel (the graphics card sometimes returns a smaller picture)', () => {
  // Seen on WebGPU on 2026-12-17: for some sides (96, 720, 768, 816, 836, 960 px) onnxruntime's
  // WebGPU code returned 2 or 3 pixels less than it was given; the CPU never did.
  const photo = (width: number, height: number) => ({
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4).fill(200),
  });
  const echo = (shortBy: (side: number) => number) => {
    const sizes: [number, number][] = [];
    const model = (padded: { width: number; height: number }) => {
      sizes.push([padded.width, padded.height]);
      const width = padded.width - shortBy(padded.width);
      const height = padded.height - shortBy(padded.height);
      return Promise.resolve({
        output: new Float32Array(width * height * 3).fill(50),
        width,
        height,
      });
    };
    return { sizes, model };
  };

  it('runs once and cuts the result to the photo when the model returns what it was given', async () => {
    const { sizes, model } = echo(() => 0);
    const result = await styleWithModel(photo(161, 121), model);
    expect(sizes).toEqual([[164, 124]]);
    expect([result.width, result.height]).toEqual([161, 121]);
    expect(result.data[0]).toBe(50);
  });

  it('pads 4 more pixels on a side the model returned wrongly, and tries again', async () => {
    const { sizes, model } = echo((side) => (side === 768 ? 2 : 0));
    const result = await styleWithModel(photo(768, 1024), model);
    expect(sizes).toEqual([
      [768, 1024],
      [772, 1024],
    ]);
    expect([result.width, result.height]).toEqual([768, 1024]);
  });

  it('reads the output as the style says (a drawing: one grey value per pixel)', async () => {
    const result = await styleWithModel(
      photo(3, 3),
      (padded) =>
        Promise.resolve({
          output: new Float32Array(padded.width * padded.height).fill(1),
          width: padded.width,
          height: padded.height,
        }),
      fromDrawingOutput,
    );
    expect([result.width, result.height]).toEqual([3, 3]);
    expect(result.data.every((value) => value === 0)).toBe(true);
  });

  it('gives up after 4 tries', async () => {
    const { sizes, model } = echo(() => 2);
    await expect(styleWithModel(photo(40, 40), model)).rejects.toThrow(/size/);
    expect(sizes).toHaveLength(4);
  });
});

describe('createLatestGate', () => {
  it('lets only the last request count', () => {
    const gate = createLatestGate();
    const first = gate.next();
    const second = gate.next();
    expect(gate.isLatest(first)).toBe(false);
    expect(gate.isLatest(second)).toBe(true);
    gate.cancel();
    expect(gate.isLatest(second)).toBe(false);
  });
});

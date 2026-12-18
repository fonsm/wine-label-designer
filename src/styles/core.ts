// Photo styles: the parts that do not need the AI runtime (docs/specs/editor.md, "Photo styles";
// AGENTS.md, "Photo styles"). Loading and checking the style files, the size a photo is styled
// at, turning pixels into the model's input and back, and "only the last request counts".

import { EXPORT_DPI, mmToPx, type LabelSize } from '../print/geometry';

/** A photo is styled at its printed size at the export resolution, but at most this long side. */
export const STYLE_MAX_SIDE_PX = 1024;
/**
 * The same on phones and tablets, whose graphics chips are much slower (the project owner,
 * 2026-12-18: 8.5 s instead of 14 s on a Pixel 6).
 */
export const STYLE_MAX_SIDE_PHONE_PX = 768;

export interface RgbaPixels {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** A style file that could not be loaded, or does not match its expected hash. */
export class StyleFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StyleFileError';
  }
}

export interface StyleFileCheck {
  /** SHA-256 of the file's bytes (after unpacking, for a gzipped file), lower-case hex. */
  sha256: string;
  /** The file is stored gzipped and unpacked in the browser. */
  gzip?: boolean;
}

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes.slice().buffer);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Loads a style file (a `GET` without credentials; AGENTS.md "Photo styles") and checks it
 * against its hash. Rejects with a StyleFileError if it does not load or does not match.
 */
export async function readStyleFile(
  url: string,
  check: StyleFileCheck,
  fetcher: Fetcher = (input, init) => fetch(input, init),
): Promise<Uint8Array> {
  let bytes: Uint8Array;
  try {
    const response = await fetcher(url, { credentials: 'omit', method: 'GET' });
    if (!response.ok) throw new StyleFileError(`${url}: HTTP ${String(response.status)}`);
    const received = new Uint8Array(await response.arrayBuffer());
    bytes = check.gzip && isGzip(received) ? await gunzip(received) : received;
  } catch (error) {
    if (error instanceof StyleFileError) throw error;
    throw new StyleFileError(`${url}: ${String(error)}`);
  }
  if ((await sha256Hex(bytes)) !== check.sha256)
    throw new StyleFileError(`${url}: the file does not match its expected hash`);
  return bytes;
}

/**
 * Whether the bytes are still gzipped. A server may send a `.gz` file with Content-Encoding:
 * gzip, and the browser then unpacks it itself. Either way the hash is checked on the unpacked
 * bytes.
 */
const isGzip = (bytes: Uint8Array): boolean => bytes[0] === 0x1f && bytes[1] === 0x8b;

async function gunzip(packed: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const unpacked = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(unpacked).arrayBuffer());
}

/**
 * The pixel size a photo is styled at: enough for its printed size at the export resolution,
 * at most `maxSidePx` on the long side, keeping its aspect ratio, never enlarged.
 */
export function workingSize(
  photo: { width: number; height: number },
  printed: LabelSize,
  maxSidePx: number = STYLE_MAX_SIDE_PX,
): { width: number; height: number } {
  const needed = Math.max(
    mmToPx(printed.widthMm, EXPORT_DPI) / photo.width,
    mmToPx(printed.heightMm, EXPORT_DPI) / photo.height,
  );
  const cap = maxSidePx / Math.max(photo.width, photo.height);
  const scale = Math.min(1, needed, cap);
  if (scale === 1) return { width: photo.width, height: photo.height };
  return {
    width: Math.max(1, Math.round(photo.width * scale)),
    height: Math.max(1, Math.round(photo.height * scale)),
  };
}

/** RGBA pixels as the model's input: planar R, G, B, values 0..255. */
export function toModelInput(image: RgbaPixels): Float32Array {
  const size = image.width * image.height;
  const planar = new Float32Array(3 * size);
  for (let i = 0; i < size; i++) {
    planar[i] = image.data[i * 4] ?? 0;
    planar[size + i] = image.data[i * 4 + 1] ?? 0;
    planar[2 * size + i] = image.data[i * 4 + 2] ?? 0;
  }
  return planar;
}

/**
 * The model's output (planar R, G, B) as RGBA pixels, clamped to 0..255. The alpha of the
 * photo is kept, so transparent parts (a logo) stay transparent.
 */
export function fromModelOutput(
  output: Float32Array,
  photo: RgbaPixels,
  returned: { width: number; height: number } = photo,
): { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> } {
  const { width, height } = photo;
  // The model may return more than the photo (see padForModel): read its rows at its own width
  // and keep the photo's part, top left.
  const plane = returned.width * returned.height;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = y * returned.width + x;
      const to = (y * width + x) * 4;
      data[to] = Math.round(output[from] ?? 0);
      data[to + 1] = Math.round(output[plane + from] ?? 0);
      data[to + 2] = Math.round(output[2 * plane + from] ?? 0);
      data[to + 3] = photo.data[to + 3] ?? 255;
    }
  }
  return { width, height, data };
}

/** How dark the model's grey must be to start as a line, and to be full black (0 = paper, 1 = ink). */
const LINE_FROM = 0.1;
const LINE_FULL = 0.7;

/** RGBA pixels as a drawing model's input: planar R, G, B, values 0..1, on white paper. */
export function toDrawingInput(image: RgbaPixels): Float32Array {
  const size = image.width * image.height;
  const planar = new Float32Array(3 * size);
  for (let i = 0; i < size; i++) {
    const alpha = (image.data[i * 4 + 3] ?? 255) / 255;
    for (let channel = 0; channel < 3; channel++) {
      const value = (image.data[i * 4 + channel] ?? 0) / 255;
      planar[channel * size + i] = value * alpha + (1 - alpha);
    }
  }
  return planar;
}

/**
 * A drawing model's output (one grey value per pixel, 1 = paper) as black lines on a transparent
 * background, so the label shows through. The model's paper is not quite white and its lines not
 * quite black: LINE_FROM and LINE_FULL clean the paper and strengthen the lines for print.
 */
export function fromDrawingOutput(
  output: Float32Array,
  photo: RgbaPixels,
  returned: { width: number; height: number } = photo,
): { width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> } {
  const { width, height } = photo;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dark = 1 - (output[y * returned.width + x] ?? 1);
      const line = Math.min(1, Math.max(0, (dark - LINE_FROM) / (LINE_FULL - LINE_FROM)));
      const alpha = (y * width + x) * 4 + 3;
      data[alpha] = Math.round(line * (photo.data[alpha] ?? 255));
    }
  }
  return { width, height, data };
}

/**
 * The style models halve the picture twice and double it again, so they return sides rounded up
 * to a multiple of 4. The photo is padded to such sides first, repeating its last column and row
 * (no dark border for the model to paint), and the result is cut back with fromModelOutput.
 */
export function padForModel(
  photo: RgbaPixels,
  extra: { width: number; height: number } = { width: 0, height: 0 },
): RgbaPixels {
  const width = Math.ceil(photo.width / 4) * 4 + extra.width;
  const height = Math.ceil(photo.height / 4) * 4 + extra.height;
  if (width === photo.width && height === photo.height) return photo;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const fromY = Math.min(y, photo.height - 1);
    for (let x = 0; x < width; x++) {
      const from = (fromY * photo.width + Math.min(x, photo.width - 1)) * 4;
      data.set(photo.data.subarray(from, from + 4), (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

/** What a model returned: planar RGB values (a drawing: one grey value per pixel), and its size. */
export interface ModelResult {
  output: Float32Array;
  width: number;
  height: number;
}

const MODEL_TRIES = 4;

/**
 * Styles a photo with `model`: pads it (padForModel), runs the model and cuts the result back.
 * onnxruntime's WebGPU code sometimes returns 2 or 3 pixels less than it was given, for sides with
 * no pattern we could find (96, 720, 768, 816, 836, 960 px; seen on 2026-12-17). Read anyway, that
 * picture comes out in diagonal streaks. So the result must be exactly the size given; otherwise
 * the photo is padded 4 pixels more on that side and the model tried again, up to 4 times.
 */
export async function styleWithModel(
  photo: RgbaPixels,
  model: (padded: RgbaPixels) => Promise<ModelResult>,
  read: typeof fromModelOutput = fromModelOutput,
): Promise<{ width: number; height: number; data: Uint8ClampedArray<ArrayBuffer> }> {
  const extra = { width: 0, height: 0 };
  for (let attempt = 0; attempt < MODEL_TRIES; attempt++) {
    const padded = padForModel(photo, extra);
    const result = await model(padded);
    const widthRight = result.width === padded.width;
    const heightRight = result.height === padded.height;
    if (widthRight && heightRight) return read(result.output, photo, result);
    if (!widthRight) extra.width += 4;
    if (!heightRight) extra.height += 4;
  }
  throw new Error('The style model kept returning a picture of the wrong size');
}

/** Numbers requests so that only the last one counts (a second tap, another style, closing). */
export function createLatestGate(): {
  next: () => number;
  isLatest: (request: number) => boolean;
  cancel: () => void;
} {
  let latest = 0;
  return {
    next: () => ++latest,
    isLatest: (request) => request === latest,
    cancel: () => {
      latest++;
    },
  };
}

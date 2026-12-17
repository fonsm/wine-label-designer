// Photo to drawing: turns a photo into a line drawing (coloring-page look) with classic image
// processing, fully in the browser. No AI model, no network, no dependency (the owner's decision
// of 2026-12-16; see docs/specs/editor.md, "Photo to drawing").
//
// Pipeline: greyscale (on white, for transparent photos) -> contrast stretch -> Difference of
// Gaussians -> soft threshold (the dark side of each edge becomes ink) -> removal of tiny specks
// -> lines in the line colour on a transparent background.
//
// Plain data in, plain data out (no DOM), so the same code can run in a Web Worker later.

import { EXPORT_DPI, mmToPx, type LabelSize } from '../print/geometry';

export interface RgbaImage {
  width: number;
  height: number;
  /** RGBA, 4 bytes per pixel, row by row (like ImageData.data). */
  data: Uint8ClampedArray<ArrayBuffer>;
}

export interface LineColour {
  r: number;
  g: number;
  b: number;
}

export const DRAWING_DETAILS = ['less', 'medium', 'more'] as const;
export type DrawingDetail = (typeof DRAWING_DETAILS)[number];
export const DEFAULT_DRAWING_DETAIL: DrawingDetail = 'medium';
export const DEFAULT_LINE_COLOUR: LineColour = { r: 0, g: 0, b: 0 };

interface DetailSettings {
  /** Blur of the finer Gaussian, in pixels at the export resolution. Larger: fewer, bolder lines. */
  sigmaPx: number;
  /** How much darker (0..1) the fine blur must be than the coarse one to become a line. */
  threshold: number;
  /** Line patches smaller than this (pixels at the export resolution) are removed as specks. */
  minSpeckPx: number;
}

/** The detail levels (AC5). Values were tuned in the quality spike; see the spec. */
export const DETAIL_SETTINGS: Readonly<Record<DrawingDetail, DetailSettings>> = {
  less: { sigmaPx: 2.2, threshold: 0.04, minSpeckPx: 80 },
  medium: { sigmaPx: 1.6, threshold: 0.026, minSpeckPx: 40 },
  more: { sigmaPx: 1.1, threshold: 0.016, minSpeckPx: 16 },
};

/** The coarse Gaussian's blur, as a multiple of the fine one (the usual DoG ratio). */
const DOG_SIGMA_RATIO = 1.6;
/** A line fades in between the threshold and (1 + this) times the threshold: smooth edges. */
const LINE_SOFTNESS = 0.5;
/** The darkest and lightest share of pixels ignored by the contrast stretch. */
const STRETCH_CLIP = 0.01;
/** Photos with less contrast than this (0..1) are not stretched: it would only amplify noise. */
const MIN_STRETCH_RANGE = 0.04;

/** Below this share of line pixels, a drawing counts as almost empty (AC12). */
export const DRAWING_MIN_LINE_SHARE = 0.005;
/** Above this share of line pixels, a drawing counts as almost black (AC12). */
export const DRAWING_MAX_LINE_SHARE = 0.35;
/** A pixel counts as a line pixel for the checks from this alpha on. */
const LINE_ALPHA = 128;

export type DrawingVerdict = 'ok' | 'empty' | 'dark';

/** Makes the line drawing of `photo`. Same input, same output. */
export function makeDrawing(
  photo: RgbaImage,
  detail: DrawingDetail = DEFAULT_DRAWING_DETAIL,
  colour: LineColour = DEFAULT_LINE_COLOUR,
): RgbaImage {
  const { width, height, data } = photo;
  const settings = DETAIL_SETTINGS[detail];
  const grey = stretchContrast(greyscaleOnWhite(data), data);
  const fine = gaussianBlur(grey, width, height, settings.sigmaPx);
  const coarse = gaussianBlur(grey, width, height, settings.sigmaPx * DOG_SIGMA_RATIO);

  const alpha = new Uint8ClampedArray(width * height);
  const { threshold } = settings;
  for (let i = 0; i < alpha.length; i++) {
    const darkness = (coarse[i] ?? 0) - (fine[i] ?? 0);
    if (darkness <= threshold) continue;
    const strength = Math.min(1, (darkness - threshold) / (threshold * LINE_SOFTNESS));
    // Transparent parts of the photo stay transparent.
    alpha[i] = Math.round(strength * (data[i * 4 + 3] ?? 0));
  }
  removeSpecks(alpha, width, height, settings.minSpeckPx);

  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < alpha.length; i++) {
    const a = alpha[i] ?? 0;
    if (a === 0) continue;
    out[i * 4] = colour.r;
    out[i * 4 + 1] = colour.g;
    out[i * 4 + 2] = colour.b;
    out[i * 4 + 3] = a;
  }
  return { width, height, data: out };
}

/** The drawing in another line colour (AC6): the same lines, new pixels. */
export function recolourDrawing(drawing: RgbaImage, colour: LineColour): RgbaImage {
  const data = new Uint8ClampedArray(drawing.data);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    data[i] = colour.r;
    data[i + 1] = colour.g;
    data[i + 2] = colour.b;
  }
  return { width: drawing.width, height: drawing.height, data };
}

/** Whether the drawing is usable, almost empty or almost black (AC12). */
export function judgeDrawing(drawing: RgbaImage): DrawingVerdict {
  let lines = 0;
  for (let i = 3; i < drawing.data.length; i += 4)
    if ((drawing.data[i] ?? 0) >= LINE_ALPHA) lines++;
  const share = lines / Math.max(1, drawing.width * drawing.height);
  if (share < DRAWING_MIN_LINE_SHARE) return 'empty';
  if (share > DRAWING_MAX_LINE_SHARE) return 'dark';
  return 'ok';
}

/**
 * The pixel size to filter a photo at: just enough to cover its printed frame at the export
 * resolution, keeping its aspect ratio, and never larger than the photo itself.
 */
export function printPixelSize(
  photo: { width: number; height: number },
  printed: LabelSize,
  dpi: number = EXPORT_DPI,
): { width: number; height: number } {
  const targetWidth = mmToPx(printed.widthMm, dpi);
  const targetHeight = mmToPx(printed.heightMm, dpi);
  const widthScale = targetWidth / photo.width;
  const heightScale = targetHeight / photo.height;
  if (widthScale >= 1 || heightScale >= 1) return { width: photo.width, height: photo.height };
  if (widthScale >= heightScale)
    return {
      width: targetWidth,
      height: Math.max(targetHeight, Math.round(photo.height * widthScale)),
    };
  return {
    width: Math.max(targetWidth, Math.round(photo.width * heightScale)),
    height: targetHeight,
  };
}

/** Luminance 0..1, with transparent pixels composited on white. */
function greyscaleOnWhite(data: Uint8ClampedArray): Float32Array {
  const grey = new Float32Array(data.length / 4);
  for (let i = 0; i < grey.length; i++) {
    const r = data[i * 4] ?? 0;
    const g = data[i * 4 + 1] ?? 0;
    const b = data[i * 4 + 2] ?? 0;
    const a = (data[i * 4 + 3] ?? 0) / 255;
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    grey[i] = a * luminance + (1 - a);
  }
  return grey;
}

/** Spreads the photo's own range of light to 0..1, so dark and flat photos still give lines. */
function stretchContrast(grey: Float32Array, data: Uint8ClampedArray): Float32Array {
  const histogram = new Uint32Array(256);
  let counted = 0;
  for (let i = 0; i < grey.length; i++) {
    if ((data[i * 4 + 3] ?? 0) === 0) continue;
    const bin = Math.round((grey[i] ?? 0) * 255);
    histogram[bin] = (histogram[bin] ?? 0) + 1;
    counted++;
  }
  if (counted === 0) return grey;
  const low = percentile(histogram, counted * STRETCH_CLIP);
  const high = percentile(histogram, counted * (1 - STRETCH_CLIP));
  const range = (high - low) / 255;
  if (range < MIN_STRETCH_RANGE) return grey;
  const offset = low / 255;
  for (let i = 0; i < grey.length; i++)
    grey[i] = Math.min(1, Math.max(0, ((grey[i] ?? 0) - offset) / range));
  return grey;
}

function percentile(histogram: Uint32Array, rank: number): number {
  let seen = 0;
  for (let value = 0; value < histogram.length; value++) {
    seen += histogram[value] ?? 0;
    if (seen > rank) return value;
  }
  return histogram.length - 1;
}

/** Separable Gaussian blur; edges repeat the border pixel. */
function gaussianBlur(
  source: Float32Array,
  width: number,
  height: number,
  sigma: number,
): Float32Array {
  const radius = Math.max(1, Math.ceil(sigma * 3));
  const kernel = new Float32Array(radius * 2 + 1);
  let sum = 0;
  for (let k = -radius; k <= radius; k++) {
    const weight = Math.exp(-(k * k) / (2 * sigma * sigma));
    kernel[k + radius] = weight;
    sum += weight;
  }
  for (let k = 0; k < kernel.length; k++) kernel[k] = (kernel[k] ?? 0) / sum;

  // Blur the rows into a transposed copy, then the rows of that copy (the columns) back: both
  // passes read memory in order, which is much faster than reading down the columns.
  const transposed = blurRowsTransposed(source, width, height, kernel, radius);
  return blurRowsTransposed(transposed, height, width, kernel, radius);
}

/** Blurs each row of `source` (width × height) and writes the result transposed (height × width). */
function blurRowsTransposed(
  source: Float32Array,
  width: number,
  height: number,
  kernel: Float32Array,
  radius: number,
): Float32Array {
  const out = new Float32Array(source.length);
  // The row, padded with its border pixels, so the inner loop needs no bounds checks.
  const padded = new Float32Array(width + 2 * radius);
  const taps = kernel.length;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    padded.set(source.subarray(row, row + width), radius);
    padded.fill(source[row] ?? 0, 0, radius);
    padded.fill(source[row + width - 1] ?? 0, radius + width);
    for (let x = 0; x < width; x++) {
      let value = 0;
      for (let k = 0; k < taps; k++) value += (padded[x + k] ?? 0) * (kernel[k] ?? 0);
      out[x * height + y] = value;
    }
  }
  return out;
}

/** Clears every 8-connected patch of line pixels smaller than `minSize` pixels. */
function removeSpecks(alpha: Uint8ClampedArray, width: number, height: number, minSize: number) {
  const seen = new Uint8Array(alpha.length);
  const patch = new Int32Array(alpha.length);
  for (let start = 0; start < alpha.length; start++) {
    if (seen[start] || alpha[start] === 0) continue;
    seen[start] = 1;
    patch[0] = start;
    let size = 1;
    for (let next = 0; next < size; next++) {
      const index = patch[next] ?? 0;
      const x = index % width;
      const y = (index - x) / width;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const neighbour = ny * width + nx;
          if (seen[neighbour] || alpha[neighbour] === 0) continue;
          seen[neighbour] = 1;
          patch[size++] = neighbour;
        }
      }
    }
    if (size < minSize) for (let k = 0; k < size; k++) alpha[patch[k] ?? 0] = 0;
  }
}

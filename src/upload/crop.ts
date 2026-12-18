// Cutting and turning the shopper's photo for the seal (the owner's decision of 2026-12-07, like a
// profile picture): the photo lies behind a round cut-out and always covers it; the shopper moves
// it, zooms in (1 to CROP_MAX_ZOOM times) and turns it (in quarter turns, and up to
// CROP_MAX_TURN_DEG either way). "Apply" draws what the circle shows into a new, square picture
// (cropToImage), which then replaces the upload; nothing else is stored.
//
// Since 2026-12-18 the same for a photo spot on the label (src/editor/PhotoCropDialog.tsx): there
// the cut-out is the spot's box, which the photo covers to its corners, also when it is turned.
//
// The view is kept in the photo's own pixels: (panX, panY) is the photo's point at the cut-out's
// centre, from the photo's centre.
import { EXPORT_DPI } from '../print/geometry';
import type { CleanImage, OutputImageType } from './types';

export const CROP_MAX_ZOOM = 4;
export const CROP_MAX_TURN_DEG = 45;

const MM_PER_INCH = 25.4;

export interface CropView {
  /** 1: the photo just covers the circle. */
  zoom: number;
  /** Clockwise quarter turns, 0 to 3. */
  quarterTurns: number;
  /** The fine turn in degrees, clockwise, −CROP_MAX_TURN_DEG to CROP_MAX_TURN_DEG. */
  fineDeg: number;
  panX: number;
  panY: number;
}

export interface PhotoSize {
  width: number;
  height: number;
}

export interface CropBox {
  width: number;
  height: number;
}

/** The cut-out: a circle (its diameter) or a box, in screen pixels or in print millimetres. */
export type CropFrame = number | CropBox;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * How wide and high the cut-out is along the photo's own (turned) sides. A circle stays a circle
 * when turned; a turned box needs more of the photo.
 */
function frameSpan(view: CropView, frame: CropFrame): CropBox {
  if (typeof frame === 'number') return { width: frame, height: frame };
  // Quarter turns swap the sides exactly, without rounding errors.
  const turned = view.quarterTurns % 2 === 1;
  const across = turned ? frame.height : frame.width;
  const down = turned ? frame.width : frame.height;
  const cos = Math.cos(radians(view.fineDeg));
  const sin = Math.abs(Math.sin(radians(view.fineDeg)));
  return { width: across * cos + down * sin, height: across * sin + down * cos };
}

export const INITIAL_CROP: CropView = { zoom: 1, quarterTurns: 0, fineDeg: 0, panX: 0, panY: 0 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Screen pixels per photo pixel: at zoom 1 the photo just covers the cut-out. */
export function cropScale(view: CropView, photo: PhotoSize, frame: CropFrame): number {
  const span = frameSpan(view, frame);
  return Math.max(span.width / photo.width, span.height / photo.height) * view.zoom;
}

/** The view within its limits: the cut-out (by default a circle) never leaves the photo. */
export function clampCrop(view: CropView, photo: PhotoSize, frame: CropFrame = 1): CropView {
  const limited = {
    zoom: clamp(view.zoom, 1, CROP_MAX_ZOOM),
    quarterTurns: ((Math.round(view.quarterTurns) % 4) + 4) % 4,
    fineDeg: clamp(view.fineDeg, -CROP_MAX_TURN_DEG, CROP_MAX_TURN_DEG),
    panX: view.panX,
    panY: view.panY,
  };
  // The cut-out in photo pixels.
  const scale = cropScale(limited, photo, frame);
  const span = frameSpan(limited, frame);
  const roomX = Math.max(0, (photo.width - span.width / scale) / 2);
  const roomY = Math.max(0, (photo.height - span.height / scale) / 2);
  return {
    ...limited,
    panX: clamp(view.panX, -roomX, roomX),
    panY: clamp(view.panY, -roomY, roomY),
  };
}

/** The whole turn in degrees, clockwise. */
export function cropAngleDeg(view: CropView): number {
  return view.quarterTurns * 90 + view.fineDeg;
}

/** A quarter turn more, clockwise. */
export function turnQuarter(view: CropView): CropView {
  return { ...view, quarterTurns: (view.quarterTurns + 1) % 4 };
}

/** The photo moved with the pointer by `by` screen pixels on the screen. */
export function dragCrop(
  view: CropView,
  photo: PhotoSize,
  frame: CropFrame,
  by: { x: number; y: number },
): CropView {
  const scale = cropScale(view, photo, frame);
  const angle = radians(cropAngleDeg(view));
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // The pointer's move in the photo's own (turned) directions.
  const dx = (by.x * cos + by.y * sin) / scale;
  const dy = (-by.x * sin + by.y * cos) / scale;
  return clampCrop({ ...view, panX: view.panX - dx, panY: view.panY - dy }, photo, frame);
}

/**
 * Draws the view onto a window (`size`: a square this many pixels across, or a box), the cut-out
 * (`frame`, by default the whole window) in its middle: the photo turned around its centre. Used for the window
 * (with room around the cut-out) and for the cut picture alike.
 */
export function drawCrop(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  photo: PhotoSize,
  view: CropView,
  size: CropFrame,
  frame: CropFrame = size,
): void {
  const scale = cropScale(view, photo, frame);
  const { width, height } = typeof size === 'number' ? { width: size, height: size } : size;
  context.save();
  context.translate(width / 2, height / 2);
  context.rotate(radians(cropAngleDeg(view)));
  context.scale(scale, scale);
  context.drawImage(
    image,
    -photo.width / 2 - view.panX,
    -photo.height / 2 - view.panY,
    photo.width,
    photo.height,
  );
  context.restore();
}

/**
 * The cut picture's size: the circle (`diameterMm` in print) at EXPORT_DPI, but never more pixels
 * than the photo shows across it. `sharp` is false when the photo has fewer pixels than print
 * needs (the shopper zoomed in too far, or the photo is small).
 */
export function cropOutputPx(
  view: CropView,
  photo: PhotoSize,
  diameterMm: number,
): { px: number; sharp: boolean } {
  const needed = Math.round((diameterMm / MM_PER_INCH) * EXPORT_DPI);
  const shown = Math.floor(Math.min(photo.width, photo.height) / view.zoom);
  return { px: Math.max(1, Math.min(needed, shown)), sharp: shown >= needed };
}

/** The same for a box in print millimetres: the cut picture has its shape. */
export function cropOutputSize(
  view: CropView,
  photo: PhotoSize,
  box: CropBox,
): PhotoSize & { sharp: boolean } {
  const needed = EXPORT_DPI / MM_PER_INCH;
  // Photo pixels per millimetre.
  const shown = 1 / cropScale(view, photo, box);
  const perMm = Math.min(needed, shown);
  return {
    width: Math.max(1, Math.round(box.width * perMm)),
    height: Math.max(1, Math.round(box.height * perMm)),
    sharp: shown >= needed,
  };
}

/**
 * The cut picture: what the cut-out (`frame`, in print millimetres) shows, as a new image without
 * metadata. A circle gives a square picture, a box one in its shape.
 */
export async function cropToImage(
  image: CanvasImageSource,
  photo: PhotoSize,
  view: CropView,
  frame: CropFrame,
  type: OutputImageType,
): Promise<CleanImage> {
  let size: PhotoSize;
  if (typeof frame === 'number') {
    const { px } = cropOutputPx(view, photo, frame);
    size = { width: px, height: px };
  } else {
    const { width, height } = cropOutputSize(view, photo, frame);
    size = { width, height };
  }
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no 2d context');
  // A JPEG has no transparency: the corners outside a turned photo are white, never black.
  // A box is covered to its corners: a PNG's own transparency stays.
  if (typeof frame === 'number' || type === 'image/jpeg') {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, size.width, size.height);
  }
  drawCrop(context, image, photo, view, typeof frame === 'number' ? size.width : size);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, 0.92);
  });
  if (!blob) throw new Error('the photo could not be encoded');
  return { blob, type, ...size };
}

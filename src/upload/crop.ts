// Cutting and turning the shopper's photo for the seal (the owner's decision of 2026-12-07, like a
// profile picture): the photo lies behind a round cut-out and always covers it; the shopper moves
// it, zooms in (1 to CROP_MAX_ZOOM times) and turns it (in quarter turns, and up to
// CROP_MAX_TURN_DEG either way). "Apply" draws what the circle shows into a new, square picture
// (cropToImage), which then replaces the upload; nothing else is stored.
//
// The view is kept in the photo's own pixels: (panX, panY) is the photo's point at the circle's
// centre, from the photo's centre. A circle stays a circle when turned, so how far it may move
// does not depend on the turn.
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

export const INITIAL_CROP: CropView = { zoom: 1, quarterTurns: 0, fineDeg: 0, panX: 0, panY: 0 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Screen pixels per photo pixel, for a circle `diameterPx` across. */
export function cropScale(view: CropView, photo: PhotoSize, diameterPx: number): number {
  return (diameterPx / Math.min(photo.width, photo.height)) * view.zoom;
}

/** The view within its limits: the circle never leaves the photo. */
export function clampCrop(view: CropView, photo: PhotoSize): CropView {
  const zoom = clamp(view.zoom, 1, CROP_MAX_ZOOM);
  // The circle's radius in photo pixels.
  const radius = Math.min(photo.width, photo.height) / 2 / zoom;
  const roomX = Math.max(0, photo.width / 2 - radius);
  const roomY = Math.max(0, photo.height / 2 - radius);
  return {
    zoom,
    quarterTurns: ((Math.round(view.quarterTurns) % 4) + 4) % 4,
    fineDeg: clamp(view.fineDeg, -CROP_MAX_TURN_DEG, CROP_MAX_TURN_DEG),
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

/** The photo moved with the pointer by `by` screen pixels (circle `diameterPx` across). */
export function dragCrop(
  view: CropView,
  photo: PhotoSize,
  diameterPx: number,
  by: { x: number; y: number },
): CropView {
  const scale = cropScale(view, photo, diameterPx);
  const angle = (cropAngleDeg(view) * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  // The pointer's move in the photo's own (turned) directions.
  const dx = (by.x * cos + by.y * sin) / scale;
  const dy = (-by.x * sin + by.y * cos) / scale;
  return clampCrop({ ...view, panX: view.panX - dx, panY: view.panY - dy }, photo);
}

/**
 * Draws the view onto a square `sizePx` across, the cut-out circle (`diameterPx`, by default the
 * whole square) in its middle: the photo turned around the circle's centre. Used for the window
 * (with room around the circle) and for the cut picture alike.
 */
export function drawCrop(
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  photo: PhotoSize,
  view: CropView,
  sizePx: number,
  diameterPx = sizePx,
): void {
  const scale = cropScale(view, photo, diameterPx);
  context.save();
  context.translate(sizePx / 2, sizePx / 2);
  context.rotate((cropAngleDeg(view) * Math.PI) / 180);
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

/** The cut picture: what the circle shows, as a new square image (no metadata). */
export async function cropToImage(
  image: CanvasImageSource,
  photo: PhotoSize,
  view: CropView,
  diameterMm: number,
  type: OutputImageType,
): Promise<CleanImage> {
  const { px } = cropOutputPx(view, photo, diameterMm);
  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no 2d context');
  // A JPEG has no transparency: the corners outside a turned photo are white, never black.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, px, px);
  drawCrop(context, image, photo, view, px);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, 0.92);
  });
  if (!blob) throw new Error('the photo could not be encoded');
  return { blob, type, width: px, height: px };
}

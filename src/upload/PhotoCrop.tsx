// Choosing the part of a photo to use (the owner's decision of 2026-12-07 for the collar's seal,
// like a profile picture; since 2026-12-18 also for a photo spot on the label): the photo behind a
// cut-out, the rest of it dimmed around it. The shopper drags it (mouse, finger, or the arrow
// keys), zooms in (slider, or pinching with two fingers), turns it a little (−45° to +45°) or by a
// quarter. "Apply" hands over the cut picture (crop.ts); "Cancel" changes nothing.
import { useEffect, useId, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import {
  CROP_MAX_TURN_DEG,
  CROP_MAX_ZOOM,
  clampCrop,
  cropOutputPx,
  cropOutputSize,
  cropToImage,
  dragCrop,
  drawCrop,
  turnQuarter,
  type CropView,
  type CropFrame,
} from './crop';
import type { CleanImage, OutputImageType } from './types';
import { clipPath, tracePath, type PhotoClip } from '../render/clip';

/** An arrow key moves the photo this many CSS pixels (with Shift, five times as far). */
const KEY_STEP_PX = 8;

export interface CropSource {
  dataUrl: string;
  type: OutputImageType;
}

interface PhotoCropProps {
  title: string;
  help: string;
  /** The accessible name of the window with the photo. */
  canvasLabel: string;
  source: CropSource;
  /** Where to start (the last view of this photo, or the start). */
  view: CropView;
  /** The cut-out in print millimetres (a circle's diameter, or a box): the cut picture's size. */
  frameMm: CropFrame;
  /** A box's outline (a photo spot's shape), drawn in the window. */
  clip?: PhotoClip | undefined;
  /** The window in CSS pixels, and the longest the cut-out may be in it, across and down. */
  windowPx: number;
  insidePx: { width: number; height: number };
  /** The window takes the focus when it opens. */
  takesFocus?: boolean;
  onApply: (image: CleanImage, view: CropView) => void;
  onCancel: () => void;
}

interface Loaded {
  image: HTMLImageElement;
  width: number;
  height: number;
}

export function PhotoCrop({
  title,
  help,
  canvasLabel,
  source,
  view: start,
  frameMm,
  clip,
  windowPx,
  insidePx,
  takesFocus = false,
  onApply,
  onCancel,
}: PhotoCropProps) {
  const t = useT();
  const titleId = useId();
  const helpId = useId();
  const zoomId = useId();
  const turnId = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The cut-out in the window, as large as fits; the window is as high as it needs.
  const box = typeof frameMm === 'number' ? { width: frameMm, height: frameMm } : frameMm;
  const pxPerMm = Math.min(insidePx.width / box.width, insidePx.height / box.height);
  const cutWidth = box.width * pxPerMm;
  const cutHeight = box.height * pxPerMm;
  const round = typeof frameMm === 'number';
  const frame: CropFrame = round ? cutWidth : { width: cutWidth, height: cutHeight };
  const windowHeight = Math.round(cutHeight + windowPx - insidePx.width);
  const [photo, setPhoto] = useState<Loaded | null>(null);
  const [view, setView] = useState<CropView>(start);
  const [busy, setBusy] = useState(false);
  // Pointers on the window: one drags, two pinch.
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    if (takesFocus) canvasRef.current?.focus();
  }, [takesFocus]);

  useEffect(() => {
    let active = true;
    const image = new Image();
    image.src = source.dataUrl;
    void image.decode().then(() => {
      if (!active) return;
      const loaded = { image, width: image.naturalWidth, height: image.naturalHeight };
      setPhoto(loaded);
    });
    return () => {
      active = false;
    };
  }, [source.dataUrl]);

  // Within its limits for this photo and cut-out (a photo spot may have changed its shape).
  const shownView = photo ? clampCrop(view, photo, frame) : view;

  // Draw the window: the photo, dimmed outside the cut-out, the cut-out's edge.
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !photo) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(windowPx * ratio);
    canvas.height = Math.round(windowHeight * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, windowPx, windowHeight);
    drawCrop(
      context,
      photo.image,
      photo,
      shownView,
      { width: windowPx, height: windowHeight },
      frame,
    );
    const outline = clipPath(round ? 'ellipse' : clip, cutWidth, cutHeight) ?? [
      ['M', 0, 0],
      ['L', cutWidth, 0],
      ['L', cutWidth, cutHeight],
      ['L', 0, cutHeight],
      ['Z'],
    ];
    const left = (windowPx - cutWidth) / 2;
    const top = (windowHeight - cutHeight) / 2;
    context.translate(left, top);
    context.beginPath();
    context.rect(-left, -top, windowPx, windowHeight);
    tracePath(context, outline);
    context.fillStyle = 'rgba(0, 0, 0, 0.55)';
    context.fill('evenodd');
    context.beginPath();
    tracePath(context, outline);
    context.strokeStyle = '#ffffff';
    context.lineWidth = 2;
    context.stroke();
  });

  const update = (next: (current: CropView, loaded: Loaded) => CropView) => {
    if (!photo) return;
    setView((current) => clampCrop(next(clampCrop(current, photo, frame), photo), photo, frame));
  };

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const all = pointers.current;
    const previous = all.get(event.pointerId);
    if (!previous) return;
    const now = { x: event.clientX, y: event.clientY };
    if (all.size === 1) {
      update((current, loaded) =>
        dragCrop(current, loaded, frame, { x: now.x - previous.x, y: now.y - previous.y }),
      );
    } else if (all.size === 2) {
      // Pinching: the zoom follows the distance between the two fingers.
      const other = [...all.entries()].find(([id]) => id !== event.pointerId)?.[1];
      if (other) {
        const before = Math.hypot(previous.x - other.x, previous.y - other.y);
        const after = Math.hypot(now.x - other.x, now.y - other.y);
        if (before > 0)
          update((current) => ({ ...current, zoom: (current.zoom * after) / before }));
      }
    }
    all.set(event.pointerId, now);
  }

  function onPointerEnd(event: React.PointerEvent<HTMLCanvasElement>) {
    pointers.current.delete(event.pointerId);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLCanvasElement>) {
    const step = event.shiftKey ? 5 * KEY_STEP_PX : KEY_STEP_PX;
    const moves: Record<string, { x: number; y: number }> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: -step },
      ArrowDown: { x: 0, y: step },
    };
    const by = moves[event.key];
    if (by) {
      event.preventDefault();
      update((current, loaded) => dragCrop(current, loaded, frame, by));
    } else if (event.key === '+' || event.key === '-') {
      event.preventDefault();
      const delta = event.key === '+' ? 0.1 : -0.1;
      update((current) => ({ ...current, zoom: current.zoom + delta }));
    }
  }

  async function apply() {
    if (!photo) return;
    setBusy(true);
    try {
      onApply(await cropToImage(photo.image, photo, shownView, frameMm, source.type), shownView);
    } finally {
      setBusy(false);
    }
  }

  const output = (loaded: Loaded) =>
    typeof frameMm === 'number'
      ? cropOutputPx(shownView, loaded, frameMm)
      : cropOutputSize(shownView, loaded, frameMm);
  const sharp = photo ? output(photo).sharp : true;

  return (
    <section className="photo-crop" role="group" aria-labelledby={titleId}>
      <h3 id={titleId}>{title}</h3>
      <canvas
        ref={canvasRef}
        className="photo-crop-window"
        role="application"
        aria-label={canvasLabel}
        aria-describedby={helpId}
        tabIndex={0}
        style={{ width: windowPx, height: windowHeight }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
      />
      <p id={helpId} className="editor-hint">
        {help}
      </p>
      <div className="editor-field">
        <label htmlFor={zoomId}>{t('editor:collar.cropZoom')}</label>
        <input
          id={zoomId}
          type="range"
          min={1}
          max={CROP_MAX_ZOOM}
          step={0.05}
          value={shownView.zoom}
          // Until the photo is loaded a change would be lost (update() needs its size).
          disabled={!photo}
          onChange={(event) => {
            const zoom = Number(event.target.value);
            update((current) => ({ ...current, zoom }));
          }}
        />
      </div>
      <div className="editor-field">
        <label htmlFor={turnId}>{t('editor:collar.cropTurn')}</label>
        <input
          id={turnId}
          type="range"
          min={-CROP_MAX_TURN_DEG}
          max={CROP_MAX_TURN_DEG}
          step={1}
          value={shownView.fineDeg}
          disabled={!photo}
          onChange={(event) => {
            const fineDeg = Number(event.target.value);
            update((current) => ({ ...current, fineDeg }));
          }}
        />
        <output htmlFor={turnId}>{`${String(shownView.fineDeg)}°`}</output>
      </div>
      <div className="photo-crop-buttons">
        <button
          type="button"
          disabled={!photo}
          onClick={() => {
            update((current) => turnQuarter(current));
          }}
        >
          {t('editor:collar.cropTurn90')}
        </button>
        <button
          type="button"
          disabled={!photo}
          onClick={() => {
            update((current) => ({ ...current, panX: 0, panY: 0 }));
          }}
        >
          {t('editor:collar.cropCentre')}
        </button>
      </div>
      {!sharp && (
        <p className="photo-crop-warning" role="status">
          {t('editor:collar.cropBlurry')}
        </p>
      )}
      <div className="photo-crop-buttons photo-crop-end">
        <button
          type="button"
          className="photo-crop-apply"
          disabled={!photo || busy}
          onClick={() => void apply()}
        >
          {t('editor:collar.cropApply')}
        </button>
        <button type="button" onClick={onCancel}>
          {t('editor:collar.cropCancel')}
        </button>
      </div>
    </section>
  );
}

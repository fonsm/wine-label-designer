// Fitting the shopper's photo into the seal (the owner's decision of 2026-12-07, like a profile
// picture): the photo behind a round cut-out, the rest of it dimmed around the circle. The shopper
// drags it (mouse, finger, or the arrow keys), zooms in (slider, or pinching with two fingers),
// turns it a little (−45° to +45°) or by a quarter. "Apply" hands over the cut picture
// (src/upload/crop.ts); "Cancel" changes nothing.
import { useEffect, useId, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import {
  CROP_MAX_TURN_DEG,
  CROP_MAX_ZOOM,
  clampCrop,
  cropOutputPx,
  cropToImage,
  dragCrop,
  drawCrop,
  turnQuarter,
  type CropView,
} from '../upload/crop';
import type { CleanImage, OutputImageType } from '../upload/types';

/** The window's square in CSS pixels, and the circle in it (the rest shows the photo dimmed). */
const WINDOW_PX = 260;
const CIRCLE_PX = 200;
/** An arrow key moves the photo this many CSS pixels (with Shift, five times as far). */
const KEY_STEP_PX = 8;

export interface CropSource {
  dataUrl: string;
  type: OutputImageType;
}

interface SealPhotoCropProps {
  source: CropSource;
  /** Where to start (the last view of this photo, or the start). */
  view: CropView;
  /** The circle's size in print, for the cut picture's resolution. */
  diameterMm: number;
  onApply: (image: CleanImage, view: CropView) => void;
  onCancel: () => void;
}

interface Loaded {
  image: HTMLImageElement;
  width: number;
  height: number;
}

export function SealPhotoCrop({
  source,
  view: start,
  diameterMm,
  onApply,
  onCancel,
}: SealPhotoCropProps) {
  const t = useT();
  const titleId = useId();
  const helpId = useId();
  const zoomId = useId();
  const turnId = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<Loaded | null>(null);
  const [view, setView] = useState<CropView>(start);
  const [busy, setBusy] = useState(false);
  // Pointers on the window: one drags, two pinch.
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    let active = true;
    const image = new Image();
    image.src = source.dataUrl;
    void image.decode().then(() => {
      if (!active) return;
      const loaded = { image, width: image.naturalWidth, height: image.naturalHeight };
      setPhoto(loaded);
      setView((current) => clampCrop(current, loaded));
    });
    return () => {
      active = false;
    };
  }, [source.dataUrl]);

  // Draw the window: the photo, dimmed outside the circle, the circle's edge.
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || !photo) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(WINDOW_PX * ratio);
    canvas.height = Math.round(WINDOW_PX * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, WINDOW_PX, WINDOW_PX);
    drawCrop(context, photo.image, photo, view, WINDOW_PX, CIRCLE_PX);
    context.beginPath();
    context.rect(0, 0, WINDOW_PX, WINDOW_PX);
    context.arc(WINDOW_PX / 2, WINDOW_PX / 2, CIRCLE_PX / 2, 0, 2 * Math.PI, true);
    context.fillStyle = 'rgba(0, 0, 0, 0.55)';
    context.fill('evenodd');
    context.beginPath();
    context.arc(WINDOW_PX / 2, WINDOW_PX / 2, CIRCLE_PX / 2, 0, 2 * Math.PI);
    context.strokeStyle = '#ffffff';
    context.lineWidth = 2;
    context.stroke();
  }, [photo, view]);

  const update = (next: (current: CropView, loaded: Loaded) => CropView) => {
    if (!photo) return;
    setView((current) => clampCrop(next(current, photo), photo));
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
        dragCrop(current, loaded, CIRCLE_PX, { x: now.x - previous.x, y: now.y - previous.y }),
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
      update((current, loaded) => dragCrop(current, loaded, CIRCLE_PX, by));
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
      onApply(await cropToImage(photo.image, photo, view, diameterMm, source.type), view);
    } finally {
      setBusy(false);
    }
  }

  const sharp = photo ? cropOutputPx(view, photo, diameterMm).sharp : true;

  return (
    <section className="seal-crop" role="group" aria-labelledby={titleId}>
      <h3 id={titleId}>{t('editor:collar.cropTitle')}</h3>
      <canvas
        ref={canvasRef}
        className="seal-crop-window"
        role="application"
        aria-label={t('editor:collar.cropCanvas')}
        aria-describedby={helpId}
        tabIndex={0}
        style={{ width: WINDOW_PX, height: WINDOW_PX }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
      />
      <p id={helpId} className="editor-hint">
        {t('editor:collar.cropHelp')}
      </p>
      <div className="editor-field">
        <label htmlFor={zoomId}>{t('editor:collar.cropZoom')}</label>
        <input
          id={zoomId}
          type="range"
          min={1}
          max={CROP_MAX_ZOOM}
          step={0.05}
          value={view.zoom}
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
          value={view.fineDeg}
          disabled={!photo}
          onChange={(event) => {
            const fineDeg = Number(event.target.value);
            update((current) => ({ ...current, fineDeg }));
          }}
        />
        <output htmlFor={turnId}>{`${String(view.fineDeg)}°`}</output>
      </div>
      <div className="seal-crop-buttons">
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
        <p className="seal-crop-warning" role="status">
          {t('editor:collar.cropBlurry')}
        </p>
      )}
      <div className="seal-crop-buttons">
        <button
          type="button"
          className="seal-crop-apply"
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

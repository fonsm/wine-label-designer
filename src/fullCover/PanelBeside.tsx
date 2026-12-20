// The full cover's fixed panel, shown locked left of the editor's canvas at the canvas's scale,
// with the product's real details (docs/specs/full-cover-label.md, "In the popup"). It cannot be
// selected or changed; a click opens "Back of the bottle", where its colour is chosen. A dashed
// line marks the overlap strip, which the label's right end covers on the bottle (not printed).
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { drawPanel, spineColor } from './drawPanel';
import type { PanelLayout } from './panelLayout';

/** The overlap guide's dashes, in mm. */
const GUIDE_DASH_MM = 1.5;
const GUIDE_WIDTH_MM = 0.3;

export function panelBesideWidthMm(layout: PanelLayout, bleedMm: number): number {
  return bleedMm + layout.size.widthMm;
}

export function PanelBeside({
  layout,
  panelColor,
  overlapMm,
  bleedMm,
  onOpen,
}: {
  layout: PanelLayout;
  panelColor: string;
  overlapMm: number;
  /** The canvas's bleed: the panel shows it too (left, top and bottom), so both line up. */
  bleedMm: number;
  onOpen: () => void;
}) {
  const t = useT();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [widthPx, setWidthPx] = useState(0);
  const widthMm = panelBesideWidthMm(layout, bleedMm);
  const heightMm = layout.size.heightMm + 2 * bleedMm;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => {
      setWidthPx(canvas.clientWidth);
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context || widthPx === 0) return;
    const pxPerMm = (widthPx * (window.devicePixelRatio || 1)) / widthMm;
    canvas.width = Math.round(widthMm * pxPerMm);
    canvas.height = Math.round(heightMm * pxPerMm);
    context.save();
    context.translate(bleedMm * pxPerMm, bleedMm * pxPerMm);
    drawPanel(context, layout, panelColor, { pxPerMm, bleedMm });
    context.strokeStyle = spineColor(panelColor);
    context.lineWidth = GUIDE_WIDTH_MM * pxPerMm;
    context.setLineDash([GUIDE_DASH_MM * pxPerMm, GUIDE_DASH_MM * pxPerMm]);
    context.beginPath();
    context.moveTo(overlapMm * pxPerMm, -bleedMm * pxPerMm);
    context.lineTo(overlapMm * pxPerMm, (layout.size.heightMm + bleedMm) * pxPerMm);
    context.stroke();
    context.restore();
  }, [widthPx, layout, panelColor, overlapMm, bleedMm, widthMm, heightMm]);

  return (
    <button
      type="button"
      className="full-cover-panel"
      aria-label={t('export:fullCover.panel')}
      data-testid="full-cover-panel"
      data-panel-color={panelColor}
      onClick={onOpen}
      style={{ aspectRatio: `${String(widthMm)} / ${String(heightMm)}` }}
    >
      <canvas ref={canvasRef} aria-hidden />
    </button>
  );
}

// The whole full cover as one picture, for the 3D and flat previews: the panel, drawn by the app,
// left of the design's picture, at the design picture's scale.
import type { FullCoverSize } from '../print/geometry';
import { drawPanel } from './drawPanel';
import type { PanelLayout } from './panelLayout';

/** The whole label's picture size for a design picture of this size (trim size, no bleed). */
export function wholeLabelSize(
  design: { width: number; height: number },
  cover: FullCoverSize,
): { width: number; height: number; pxPerMm: number; panelPx: number } {
  const pxPerMm = design.width / (cover.widthMm - cover.panelWidthMm);
  return {
    width: Math.round(cover.widthMm * pxPerMm),
    height: design.height,
    pxPerMm,
    panelPx: Math.round(cover.panelWidthMm * pxPerMm),
  };
}

/** Draws the panel and, right of it, the design picture into `target`. */
export function drawWholeLabel(
  target: HTMLCanvasElement,
  design: HTMLCanvasElement,
  layout: PanelLayout,
  panelColor: string,
  cover: FullCoverSize,
): HTMLCanvasElement {
  const size = wholeLabelSize(design, cover);
  target.width = size.width;
  target.height = size.height;
  const context = target.getContext('2d');
  if (!context) return target;
  drawPanel(context, layout, panelColor, { pxPerMm: size.pxPerMm });
  context.drawImage(design, size.panelPx, 0, size.width - size.panelPx, size.height);
  return target;
}

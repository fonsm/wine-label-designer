// The panel's layout in the browser: its fonts loaded first, then measured like the PDF does
// (src/export/exportPdf.ts), so the popup offers a full cover only if its details fit.
import { loadFonts } from '../render/fonts';
import { canvasMeasurePanel, panelFontSpecs } from './drawPanel';
import type { FullCoverOffer } from './offer';
import { layoutPanel, type PanelLayout } from './panelLayout';

export async function preparePanel(
  offer: FullCoverOffer,
): Promise<{ layout: PanelLayout } | { problem: string }> {
  await loadFonts(panelFontSpecs());
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return { problem: 'the browser cannot draw (no 2d canvas)' };
  return layoutPanel(offer, offer.wine, offer.labelLanguage, canvasMeasurePanel(context));
}

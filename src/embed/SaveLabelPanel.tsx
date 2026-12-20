// "Save label" in the popup of a shop page (AGENTS.md, "Order upload"): creates the label's
// print PDF and its design file, and hands both to the page (LabelOption), which attaches them
// to the theme's product form. Nothing is sent here. A notice before the button says what
// happens with them.
import { useId, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { withDesignId, type DesignWithId } from '../model/designId';
import type { Design } from '../model/schema';
import { serializeDesign } from '../model/serialize';
import { EmptySpotNotice } from '../export/EmptySpotNotice';
import type { ExportOptions } from '../export/plan';
import type { FullCoverOffer } from '../fullCover/offer';
import type { PanelLayout } from '../fullCover/panelLayout';
import { DEFAULT_PAPER, type Paper } from './paper';

/**
 * The PDF the shop prints from: the page is the label size, with bleed (as for a print shop).
 * An assumption in docs/specs/orders-and-designs.md.
 */
export const ORDER_PDF_OPTIONS: ExportOptions = { layout: 'shop', bleed: true };

/** pdf-lib and the export code are loaded on the first use only. */
const loadExport = () => import('../export/exportPdf');

export interface LabelSave {
  /**
   * Called when "Save label" is clicked. Returns what to call with the label once its PDF is
   * ready; the page drops it if the popup was closed in the meantime.
   */
  start: () => (label: SavedLabel) => void;
}

/** A saved label, as it goes with the order. */
export interface SavedLabel {
  /** The print PDF ("Label PDF"). */
  pdf: Uint8Array;
  /** The design it was made from, with its design ID (also for the small preview). */
  design: DesignWithId;
  /** The design file ("_Label design"), as "Save design file" writes it. */
  designFile: Uint8Array;
  paper: Paper;
  /** A full cover's panel, for the small preview next to "Edit label"; none for a label. */
  fullCover?: SavedFullCover | null;
}

/** The full cover being saved: its offer (sizes and details) and its panel's layout. */
export interface SavedFullCover {
  offer: FullCoverOffer;
  layout: PanelLayout;
}

/**
 * The largest order PDF: Shopify accepts files up to 20 MB in the cart. Counted as decimal
 * megabytes, a little below 20 MiB, so it stays under the limit whichever Shopify means.
 */
export const MAX_ORDER_PDF_BYTES = 20_000_000;

/**
 * Null if the PDF and the design file may be sent together: they count together against the
 * limit, as it is not known whether Shopify's limit is per file or per order line (the owner's
 * decision of 2026-12-08).
 */
export function orderTooLarge(
  pdfBytes: number,
  designBytes: number,
): { sizeMb: string; maxMb: string } | null {
  return orderPdfTooLarge(pdfBytes + designBytes);
}

/** Null if the PDF may be sent; otherwise its size and the limit in MB, for the message. */
export function orderPdfTooLarge(bytes: number): { sizeMb: string; maxMb: string } | null {
  if (bytes <= MAX_ORDER_PDF_BYTES) return null;
  // Rounded up, so a PDF just over the limit never reads as "20.0 MB".
  return {
    sizeMb: (Math.ceil(bytes / 100_000) / 10).toFixed(1),
    maxMb: String(MAX_ORDER_PDF_BYTES / 1_000_000),
  };
}

export function SaveLabelPanel({
  design,
  save,
  paper = DEFAULT_PAPER,
  fullCover = null,
}: {
  design: Design;
  save: LabelSave;
  /** The paper chosen (the popup's last step), sent with the label. */
  paper?: Paper;
  /** A full cover: the PDF is the whole label, its panel and the design. */
  fullCover?: SavedFullCover | null;
}) {
  const t = useT();
  const headingId = useId();
  const noticeId = useId();
  const [status, setStatus] = useState<'idle' | 'working' | 'error' | 'tooLarge'>('idle');
  const [tooLarge, setTooLarge] = useState<{ sizeMb: string; maxMb: string } | null>(null);

  async function run() {
    if (status === 'working') return;
    setStatus('working');
    const done = save.start();
    try {
      const { createLabelPdf } = await loadExport();
      // The design keeps its ID (one ID per design); a design without one gets it now.
      const saved = withDesignId(design);
      // A full cover's PDF has its panel, never the design alone (src/export/exportPdf.ts).
      const panelColor = saved.fullCover?.panelColor;
      if ((fullCover !== null) !== (panelColor !== undefined)) throw new Error('kind mismatch');
      const print = fullCover && panelColor ? { offer: fullCover.offer, panelColor } : null;
      const pdf = await createLabelPdf(
        saved,
        ORDER_PDF_OPTIONS,
        t('export:labelTitle'),
        undefined,
        print,
      );
      const designFile = new TextEncoder().encode(serializeDesign(saved));
      // Too large for the cart: not attached, and the shopper is told what helps.
      const problem = orderTooLarge(pdf.bytes.length, designFile.length);
      if (problem) {
        setTooLarge(problem);
        setStatus('tooLarge');
        return;
      }
      setStatus('idle');
      done({ pdf: pdf.bytes, design: saved, designFile, paper, fullCover });
    } catch {
      setStatus('error');
    }
  }

  return (
    <section className="editor-section export-panel save-label-panel" aria-labelledby={headingId}>
      <h2 id={headingId}>{t('export:label.saveTitle')}</h2>
      <EmptySpotNotice design={design} />
      <p id={noticeId} className="export-instructions">
        {t('export:label.saveNotice')}
      </p>
      <div className="export-buttons">
        <button
          type="button"
          className="export-primary"
          aria-describedby={noticeId}
          // Not `disabled`: a disabled button loses the focus, and keyboard and screen reader
          // users would be thrown out of the popup while the PDF is made.
          aria-disabled={status === 'working'}
          onClick={() => void run()}
        >
          {t('export:label.save')}
        </button>
      </div>
      {status !== 'idle' && (
        <p role={status === 'working' ? 'status' : 'alert'} data-testid="save-label-status">
          {status === 'working'
            ? t('export:label.saving')
            : status === 'tooLarge' && tooLarge
              ? t('export:label.tooLarge', { size: tooLarge.sizeMb, max: tooLarge.maxMb })
              : t('export:label.failed')}
        </p>
      )}
    </section>
  );
}

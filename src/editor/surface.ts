// What the editor's canvas shows around the design: the bleed, the safety margin and the paper.
// Labels have the print geometry's (src/print/geometry.ts); a collar template's sheet has its
// own shape (band and seal as printed), no bleed, its background colour as the paper, and a
// faint safety margin inside its cut, which itself is not drawn (the owner's decisions of
// 2026-12-07).
import { BLEED_MM, SAFE_MARGIN_MM } from '../print/geometry';
import { PAPER_COLOR } from '../render/elementNodes';
import type { Point } from '../collar/geometry';

export interface EditSurface {
  bleedMm: number;
  safeMarginMm: number;
  /** The colour under the elements. */
  paper: string;
  /**
   * A shaped surface (a collar template's sheet), in the design's coordinates (mm): the paper is
   * `outline`, outside it is shaded, and `safe` is the safety margin, drawn faintly. The outline
   * itself (the cut) is not drawn.
   */
  shape?: { outline: readonly Point[]; safe: readonly Point[] };
  /**
   * Never shown larger than printed (the owner's decision of 2026-12-07, for the collar: so the
   * shop owner does not take it for larger than it is): the canvas is at most as wide as the
   * design in CSS millimetres (96 px per inch, about real size on a screen).
   */
  atMostPrintSize?: boolean;
}

export const LABEL_SURFACE: EditSurface = {
  bleedMm: BLEED_MM,
  safeMarginMm: SAFE_MARGIN_MM,
  paper: PAPER_COLOR,
};

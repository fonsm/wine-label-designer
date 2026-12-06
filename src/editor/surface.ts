// What the editor's canvas shows around the design: the bleed, the safety margin and the paper.
// Labels have the print geometry's (src/print/geometry.ts); a collar template's front area has
// no bleed (its background colour fills the collar), its own margin and its background colour.
import { BLEED_MM, SAFE_MARGIN_MM } from '../print/geometry';
import { PAPER_COLOR } from '../render/elementNodes';

export interface EditSurface {
  bleedMm: number;
  safeMarginMm: number;
  /** The colour under the elements. */
  paper: string;
  /**
   * A round surface (a collar template's seal): the design is cut to the circle that fills its
   * square; outside it is shaded, and the trim and safety margin are circles.
   */
  round?: boolean;
}

export const LABEL_SURFACE: EditSurface = {
  bleedMm: BLEED_MM,
  safeMarginMm: SAFE_MARGIN_MM,
  paper: PAPER_COLOR,
};

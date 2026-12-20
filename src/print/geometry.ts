// The single source of truth for print geometry (AGENTS.md: "Print geometry").
// The values are assumptions, listed in docs/specs/print-and-pdf.md, unless a comment names the owner's decision.

export const LABEL_WIDTH_MM = 90;
export const LABEL_HEIGHT_MM = 120;
export const EXPORT_DPI = 300;
export const BLEED_MM = 3;
export const SAFE_MARGIN_MM = 3;

const MM_PER_INCH = 25.4;
const POINTS_PER_INCH = 72;

/** Text is placed in the PDF as a picture at this resolution, so small type stays sharp. */
export const TEXT_EXPORT_DPI = 2 * EXPORT_DPI;

/** Paper for the "own printer" layout and the calibration page (portrait). */
export const A4_PAPER = { widthMm: 210, heightMm: 297 } as const;

/** Crop marks: gap between the bleed edge (or the trim, without bleed) and the mark, length and line width. */
export const CROP_MARK_GAP_MM = 2;
export const CROP_MARK_LENGTH_MM = 5;
export const CROP_MARK_LINE_MM = 0.25;

/** Calibration page: a square and a ruler of known size to check the printer's scale. */
export const CALIBRATION_SQUARE_MM = 50;
export const CALIBRATION_RULER_MM = 150;

/**
 * The collar sheet's safety margin (src/collar/sheet.ts; the owner's decisions of 2026-12-07): a
 * collar template keeps this far from the collar's cut edge (the cut's tolerance).
 */
export const COLLAR_SAFE_MARGIN_MM = 1.5;

/**
 * The frame around the shopper's photo in the seal (the owner's decision of 2026-12-07): the photo
 * keeps this far inside the seal's edge, the collar's background colour fills the ring, so the
 * photo sits in a frame and the cut never touches it. The same on every bottle.
 */
export const SEAL_PHOTO_FRAME_MM = 2;

/** Converts millimetres to PDF points (1/72 inch). */
export function mmToPt(mm: number): number {
  return Number(((mm / MM_PER_INCH) * POINTS_PER_INCH).toFixed(9));
}

export interface LabelSize {
  widthMm: number;
  heightMm: number;
}

/** Sizes offered in the editor. The first one is the default for new designs. Add more here. */
export const LABEL_SIZE_PRESETS: readonly LabelSize[] = [
  { widthMm: LABEL_WIDTH_MM, heightMm: LABEL_HEIGHT_MM },
];

/** Range for custom label sizes (each side). Assumption. */
export const MIN_LABEL_SIZE_MM = 30;
export const MAX_LABEL_SIZE_MM = 300;

export function isValidLabelSize({ widthMm, heightMm }: LabelSize): boolean {
  return [widthMm, heightMm].every(
    (side) => Number.isFinite(side) && side >= MIN_LABEL_SIZE_MM && side <= MAX_LABEL_SIZE_MM,
  );
}

/**
 * The full-cover label (docs/specs/full-cover-label.md): flat, it is [fixed panel | design area].
 * On the bottle, the label's right end lies over the panel's left edge (the overlap).
 * The limits are assumptions until the test prints on real bottles.
 */
export const FULL_COVER_MIN_OVERLAP_MM = 3;
export const FULL_COVER_MAX_OVERLAP_MM = 20;
/** The panel's smallest width: the legal box and the spine need it. */
export const FULL_COVER_MIN_PANEL_MM = 100;
/** The white legal box on the panel: its distance from the panel's edges (the spine is right of it). */
export const FULL_COVER_BOX_MARGINS_MM = { left: 14, right: 22, top: 5, bottom: 5 } as const;
/** A slightly thinner bottle makes the overlap this much larger: the legal box stays clear of it. */
export const FULL_COVER_OVERLAP_TOLERANCE_MM = 3;

/** The whole flat label and its panel, which includes the overlap. */
export interface FullCoverSize extends LabelSize {
  panelWidthMm: number;
}

export interface FullCover extends FullCoverSize {
  /** The shopper's part, right of the panel. */
  designArea: LabelSize;
  /** The panel's left strip that the label's right end covers on the bottle. */
  overlapMm: number;
  /** The white box with the mandatory details, from the panel's top left corner. */
  legalBox: LabelSize & { x: number; y: number };
}

/** The straight body a full cover wraps around (a BottleShape). */
interface StraightBody {
  bodyRadiusMm: number;
  labelZone: { bottomMm: number; topMm: number };
}

/** Rounds away floating-point noise, so limits hold exactly (129.2 - 14.5 is 114.7). */
const exactMm = (mm: number) => Number(mm.toFixed(6));

/** A full cover's parts on this bottle, or why it cannot be offered (for the console). */
export function fullCoverGeometry(
  { widthMm, heightMm, panelWidthMm }: FullCoverSize,
  body: StraightBody,
): FullCover | { problem: string } {
  const sides = [widthMm, heightMm, panelWidthMm];
  if (!sides.every((side) => side >= MIN_LABEL_SIZE_MM && side <= MAX_LABEL_SIZE_MM)) {
    return {
      problem: `width, height and panel width must be ${String(MIN_LABEL_SIZE_MM)} to ${String(MAX_LABEL_SIZE_MM)} mm`,
    };
  }
  const overlapMm = exactMm(widthMm - 2 * Math.PI * body.bodyRadiusMm);
  if (overlapMm < FULL_COVER_MIN_OVERLAP_MM || overlapMm > FULL_COVER_MAX_OVERLAP_MM) {
    return {
      problem: `the overlap is ${overlapMm.toFixed(1)} mm, not ${String(FULL_COVER_MIN_OVERLAP_MM)} to ${String(FULL_COVER_MAX_OVERLAP_MM)} mm (the width minus the bottle's circumference)`,
    };
  }
  const straightMm = exactMm(body.labelZone.topMm - body.labelZone.bottomMm);
  if (heightMm > straightMm) {
    return { problem: `the height must be at most the straight body, ${String(straightMm)} mm` };
  }
  if (panelWidthMm < FULL_COVER_MIN_PANEL_MM) {
    return { problem: `the panel must be at least ${String(FULL_COVER_MIN_PANEL_MM)} mm wide` };
  }
  const designWidthMm = exactMm(widthMm - panelWidthMm);
  if (designWidthMm < MIN_LABEL_SIZE_MM) {
    return {
      problem: `the design area must be at least ${String(MIN_LABEL_SIZE_MM)} mm wide (the width minus the panel)`,
    };
  }
  const box = FULL_COVER_BOX_MARGINS_MM;
  const boxX = Math.max(box.left, overlapMm + FULL_COVER_OVERLAP_TOLERANCE_MM);
  return {
    widthMm,
    heightMm,
    panelWidthMm,
    designArea: { widthMm: designWidthMm, heightMm },
    overlapMm,
    legalBox: {
      x: boxX,
      y: box.top,
      widthMm: panelWidthMm - boxX - box.right,
      heightMm: heightMm - box.top - box.bottom,
    },
  };
}

export interface PixelSize {
  width: number;
  height: number;
}

/** Converts millimetres to whole pixels, rounding up so the print area is always covered. */
export function mmToPx(mm: number, dpi: number): number {
  // Round away floating-point noise first, so exact values (25.4 mm at 300 DPI) stay exact.
  return Math.ceil(Number(((mm / MM_PER_INCH) * dpi).toFixed(6)));
}

/** Pixel size of the whole label including bleed on every side. */
export function labelSizeWithBleedPx(
  dpi: number,
  size: LabelSize = { widthMm: LABEL_WIDTH_MM, heightMm: LABEL_HEIGHT_MM },
): PixelSize {
  return {
    width: mmToPx(size.widthMm + 2 * BLEED_MM, dpi),
    height: mmToPx(size.heightMm + 2 * BLEED_MM, dpi),
  };
}

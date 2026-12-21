// Where everything goes on the PDF page, in millimetres from the page's top-left corner (the
// same orientation as the design). Pure calculations: the PDF writer only follows this plan.
import type { Design, ShapeElement } from '../model/schema';
import {
  A4_PAPER,
  BLEED_MM,
  CROP_MARK_GAP_MM,
  CROP_MARK_LENGTH_MM,
  EXPORT_DPI,
  TEXT_EXPORT_DPI,
  mmToPx,
  type FullCover,
} from '../print/geometry';
import type { Point } from '../collar/geometry';
import { collarSheet, type CollarSheet } from '../collar/sheet';
import { imagePlacement } from '../render/elementNodes';
import { textEffectReachMm, type Reach } from '../render/textEffects';
import type { PhotoClip } from '../render/clip';
import type { BottleShape } from '../templates/bottles';

const MM_PER_INCH = 25.4;

/** "printer": label centred on A4 with crop marks. "shop": the page is the label (plus bleed). */
export type ExportLayout = 'printer' | 'shop';

export interface ExportOptions {
  layout: ExportLayout;
  bleed: boolean;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** An element's centre on the page and its clockwise rotation in degrees. */
export interface Frame {
  centerX: number;
  centerY: number;
  rotation: number;
}

interface PlacedBase {
  elementId: string;
  frame: Frame;
  /** What is drawn, relative to the frame centre, before rotation (mm, y downwards). */
  box: Rect;
  opacity: number;
}

export type PlacedItem =
  | (PlacedBase & {
      kind: 'text';
      pixelWidth: number;
      pixelHeight: number;
      /** How far its effects reach out of the text's box (mm): the box includes it. */
      reach: Reach;
    })
  /** A library graphic: drawn as a sharp picture, like text. */
  | (PlacedBase & { kind: 'graphic'; pixelWidth: number; pixelHeight: number })
  | (PlacedBase & {
      kind: 'image';
      assetId: string;
      /** The outline it is cut to (src/render/clip.ts), over the element's whole box. */
      clip?: { shape: PhotoClip; box: Rect };
      /** Part of the source image that is shown, in source pixels. */
      crop: Rect;
      /** Pixel size of the picture put into the PDF. */
      pixelWidth: number;
      pixelHeight: number;
      /** Resulting resolution on paper. */
      dpi: { x: number; y: number };
    })
  | (PlacedBase & { kind: 'shape'; element: ShapeElement });

export interface CropMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** A full cover's fixed panel on the page: one picture, with its bleed (left, top and bottom). */
export interface PanelPlan {
  box: Rect;
  bleedMm: number;
  pixelWidth: number;
  pixelHeight: number;
}

export interface LabelPlan {
  page: { widthMm: number; heightMm: number };
  /** The label's trim box on the page (a full cover: the panel and the design area). */
  trim: Rect;
  /**
   * Elements are cut off outside this area: the trim, or the bleed edge with bleed. On a full
   * cover it ends at the panel, so the design never covers the mandatory details.
   */
  clip: Rect;
  /** A full cover's fixed panel; null for a normal label. */
  panel: PanelPlan | null;
  items: PlacedItem[];
  cropMarks: CropMark[];
}

/** Decoded pixel size of an asset, or null if it could not be decoded. */
export type ImageSizeLookup = (assetId: string) => { width: number; height: number } | null;

function pageFor(
  options: ExportOptions,
  label: { widthMm: number; heightMm: number },
  bleed: number,
): LabelPlan['page'] {
  if (options.layout === 'shop') {
    return { widthMm: label.widthMm + 2 * bleed, heightMm: label.heightMm + 2 * bleed };
  }
  const margin = bleed + CROP_MARK_GAP_MM + CROP_MARK_LENGTH_MM;
  const needed = { widthMm: label.widthMm + 2 * margin, heightMm: label.heightMm + 2 * margin };
  const fits = (paper: { widthMm: number; heightMm: number }) =>
    needed.widthMm <= paper.widthMm && needed.heightMm <= paper.heightMm;
  const portrait = { widthMm: A4_PAPER.widthMm, heightMm: A4_PAPER.heightMm };
  const landscape = { widthMm: A4_PAPER.heightMm, heightMm: A4_PAPER.widthMm };
  if (fits(portrait)) return portrait;
  if (fits(landscape)) return landscape;
  return needed;
}

function cropMarks(trim: Rect, start: number): CropMark[] {
  const { x, y, width, height } = trim;
  const length = CROP_MARK_LENGTH_MM;
  const marks: CropMark[] = [];
  for (const lineY of [y, y + height]) {
    marks.push({ x1: x - start - length, y1: lineY, x2: x - start, y2: lineY });
    marks.push({ x1: x + width + start, y1: lineY, x2: x + width + start + length, y2: lineY });
  }
  for (const lineX of [x, x + width]) {
    marks.push({ x1: lineX, y1: y - start - length, x2: lineX, y2: y - start });
    marks.push({ x1: lineX, y1: y + height + start, x2: lineX, y2: y + height + start + length });
  }
  return marks;
}

/** Resolution of a source span shown over a length in mm: at most EXPORT_DPI, never enlarged. */
function resample(sourcePx: number, lengthMm: number): { dpi: number; pixels: number } {
  const native = sourcePx / (lengthMm / MM_PER_INCH);
  if (native > EXPORT_DPI) return { dpi: EXPORT_DPI, pixels: mmToPx(lengthMm, EXPORT_DPI) };
  return { dpi: native, pixels: Math.max(1, Math.round(sourcePx)) };
}

/** Differences of a tenth of a millimetre or less are rounding, not another size. */
const SIZE_TOLERANCE_MM = 0.05;

/** A full cover's design must have exactly the size of the design area. */
function checkDesignArea(design: Design, { designArea }: FullCover): void {
  const { widthMm, heightMm } = design.labelSize;
  if (
    Math.abs(widthMm - designArea.widthMm) > SIZE_TOLERANCE_MM ||
    Math.abs(heightMm - designArea.heightMm) > SIZE_TOLERANCE_MM
  ) {
    throw new Error(
      `The design is ${String(widthMm)} × ${String(heightMm)} mm, but the full cover's design area is ${String(designArea.widthMm)} × ${String(designArea.heightMm)} mm`,
    );
  }
}

/** `cover`: a full cover, whose design goes right of its fixed panel; null for a normal label. */
export function planLabelExport(
  design: Design,
  options: ExportOptions,
  imageSize: ImageSizeLookup,
  cover: FullCover | null = null,
): LabelPlan {
  if (cover) checkDesignArea(design, cover);
  const label = cover ?? design.labelSize;
  const panelWidth = cover?.panelWidthMm ?? 0;
  const bleed = options.bleed ? BLEED_MM : 0;
  const page = pageFor(options, label, bleed);
  const trim: Rect = {
    x: (page.widthMm - label.widthMm) / 2,
    y: (page.heightMm - label.heightMm) / 2,
    width: label.widthMm,
    height: label.heightMm,
  };
  const printed: Rect = {
    x: trim.x - bleed,
    y: trim.y - bleed,
    width: trim.width + 2 * bleed,
    height: trim.height + 2 * bleed,
  };
  const panelBox: Rect | null = cover && { ...printed, width: bleed + panelWidth };
  const clip: Rect = panelBox
    ? {
        ...printed,
        x: panelBox.x + panelBox.width,
        width: printed.width - panelBox.width,
      }
    : printed;

  const items: PlacedItem[] = [];
  for (const element of design.elements) {
    const frame: Frame = {
      centerX: trim.x + panelWidth + element.x + element.width / 2,
      centerY: trim.y + element.y + element.height / 2,
      rotation: element.rotation,
    };
    const whole: Rect = {
      x: -element.width / 2,
      y: -element.height / 2,
      width: element.width,
      height: element.height,
    };
    const base = { elementId: element.id, frame, opacity: element.opacity };
    switch (element.type) {
      case 'text': {
        // Its effects (an outline, a shadow, a 3D block) may reach out of its box.
        const reach = textEffectReachMm(element.style);
        const box: Rect = {
          x: whole.x - reach.left,
          y: whole.y - reach.top,
          width: whole.width + reach.left + reach.right,
          height: whole.height + reach.top + reach.bottom,
        };
        items.push({
          ...base,
          kind: 'text',
          box,
          reach,
          pixelWidth: mmToPx(box.width, TEXT_EXPORT_DPI),
          pixelHeight: mmToPx(box.height, TEXT_EXPORT_DPI),
        });
        break;
      }
      case 'image': {
        // An empty photo spot prints nothing.
        if (element.assetId === null) break;
        const { clip } = element.style;
        const source = imageSize(element.assetId);
        if (!source || source.width === 0 || source.height === 0) break;
        const placement = imagePlacement(
          element.style.fit,
          source.width,
          source.height,
          element.width,
          element.height,
        );
        const crop = placement.crop ?? { x: 0, y: 0, width: source.width, height: source.height };
        const horizontal = resample(crop.width, placement.width);
        const vertical = resample(crop.height, placement.height);
        items.push({
          ...base,
          kind: 'image',
          assetId: element.assetId,
          box: {
            x: whole.x + placement.x,
            y: whole.y + placement.y,
            width: placement.width,
            height: placement.height,
          },
          crop,
          pixelWidth: horizontal.pixels,
          pixelHeight: vertical.pixels,
          dpi: { x: horizontal.dpi, y: vertical.dpi },
          // Cut to its outline, if it has one other than its box.
          ...(clip && clip !== 'rect' && { clip: { shape: clip, box: whole } }),
        });
        break;
      }
      case 'shape':
        items.push({ ...base, kind: 'shape', box: whole, element });
        break;
      case 'graphic':
        items.push({
          ...base,
          kind: 'graphic',
          box: whole,
          pixelWidth: mmToPx(element.width, TEXT_EXPORT_DPI),
          pixelHeight: mmToPx(element.height, TEXT_EXPORT_DPI),
        });
        break;
    }
  }

  return {
    page,
    trim,
    clip,
    panel: panelBox && {
      box: panelBox,
      bleedMm: bleed,
      pixelWidth: mmToPx(panelBox.width, TEXT_EXPORT_DPI),
      pixelHeight: mmToPx(panelBox.height, TEXT_EXPORT_DPI),
    },
    items,
    cropMarks: options.layout === 'printer' ? cropMarks(trim, bleed + CROP_MARK_GAP_MM) : [],
  };
}

export interface CollarPlan {
  page: { widthMm: number; heightMm: number };
  /** The bottle's collar sheet (src/collar/sheet.ts): band and seal as printed and cut. */
  sheet: CollarSheet;
  /** The shape's outline on the page: where it is cut. */
  cutLine: Point[];
  /** The printed area (the shape plus the bleed): the picture is cut off outside it. */
  printArea: Point[];
  /**
   * How the cut line is drawn (a curved shape has no crop marks). "print": a thin black line on
   * A4, to cut by hand. "die": for a print shop, the die line in its own spot colour.
   */
  cutLineStyle: 'print' | 'die';
  /** The collar's picture covers the printed area's box on the page... */
  picture: Rect;
  /** ...which is this area of the sheet (in the sheet's coordinates, mm)... */
  frame: Rect;
  /** ...at the export resolution. */
  pixelWidth: number;
  pixelHeight: number;
}

const shift = (points: Point[], dx: number, dy: number) =>
  points.map((point) => ({ x: point.x + dx, y: point.y + dy }));

/**
 * Page 2 of the label PDF: the collar label, if it is switched on and the bottle has a collar
 * position. The shop layout's page is the shape plus the bleed; the printer layout puts it on
 * A4 with its cut line. A chosen template's seal is cut out with the band.
 */
export function planCollarExport(
  design: Design,
  bottle: BottleShape,
  options: ExportOptions,
): CollarPlan | null {
  if (!design.collar.enabled) return null;
  const sheet = collarSheet(bottle);
  if (!sheet) return null;
  const bleed = options.bleed ? BLEED_MM : 0;
  const withSeal = Boolean(design.collar.template?.seal);
  const grown = sheet.outline(withSeal, bleed);
  const minX = Math.min(...grown.map((point) => point.x));
  const minY = Math.min(...grown.map((point) => point.y));
  const width = Math.max(...grown.map((point) => point.x)) - minX;
  const height = Math.max(...grown.map((point) => point.y)) - minY;
  const page =
    options.layout === 'shop'
      ? { widthMm: width, heightMm: height }
      : pageFor(
          { layout: 'printer', bleed: options.bleed },
          { widthMm: width, heightMm: height },
          0,
        );
  // Where the sheet's 0, 0 lies on the page: the printed area centred.
  const dx = (page.widthMm - width) / 2 - minX;
  const dy = (page.heightMm - height) / 2 - minY;
  return {
    page,
    sheet,
    cutLine: shift(sheet.outline(withSeal, 0), dx, dy),
    printArea: shift(grown, dx, dy),
    cutLineStyle: options.layout === 'printer' ? 'print' : 'die',
    picture: { x: dx + minX, y: dy + minY, width, height },
    frame: { x: minX, y: minY, width, height },
    pixelWidth: mmToPx(width, EXPORT_DPI),
    pixelHeight: mmToPx(height, EXPORT_DPI),
  };
}

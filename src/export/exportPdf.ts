// Creates the PDFs in the browser: decodes images, draws text and photos as pictures at the
// planned size, and writes the PDF. Loaded only when the user downloads (pdf-lib is large).
import type { TFunction } from 'i18next';
import type { Design } from '../model/schema';
import { CALIBRATION_RULER_MM, CALIBRATION_SQUARE_MM, EXPORT_DPI } from '../print/geometry';
import { cachedImage } from '../render/images';
import { LabelRenderer, prepareDesign } from '../render/renderLabel';
import { drawCollarArtwork } from '../collar/render';
import { canvasMeasurePanel, drawPanelPicture, panelFontSpecs } from '../fullCover/drawPanel';
import type { FullCoverOffer } from '../fullCover/offer';
import { layoutPanel } from '../fullCover/panelLayout';
import { loadFonts } from '../render/fonts';
import type { CollarSheet } from '../collar/sheet';
import type { BottleShape } from '../templates/bottles';
import { bottleShape } from '../templates/catalog';
import { writeCalibrationPdf, writeLabelPdf, type CollarPage, type RasterImage } from './pdf';
import {
  planCollarExport,
  planLabelExport,
  type ExportOptions,
  type PanelPlan,
  type PlacedItem,
} from './plan';

/** JPEG quality for resampled photos: no visible loss in print. */
const JPEG_QUALITY = 0.92;

export interface LabelPdfResult {
  bytes: Uint8Array;
  /** Images that end up below EXPORT_DPI on paper. */
  lowResolutionImages: number;
}

async function canvasBytes(canvas: HTMLCanvasElement, format: RasterImage['format']) {
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, format === 'jpeg' ? 'image/jpeg' : 'image/png', JPEG_QUALITY);
  });
  if (!blob) throw new Error('canvas could not be encoded');
  return new Uint8Array(await blob.arrayBuffer());
}

function dataUrlBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

async function rasterize(
  item: Exclude<PlacedItem, { kind: 'shape' }>,
  design: Design,
  renderer: LabelRenderer,
): Promise<RasterImage | null> {
  const element = design.elements.find((candidate) => candidate.id === item.elementId);
  if (!element) return null;
  if (item.kind === 'text' || item.kind === 'graphic') {
    // A text's picture includes the room its effects need around its box.
    const reach = item.kind === 'text' ? item.reach : undefined;
    return {
      format: 'png',
      bytes: await canvasBytes(
        renderer.drawElement(element, design, item.pixelWidth, item.pixelHeight, reach),
        'png',
      ),
    };
  }
  const dataUrl = design.assets[item.assetId]?.dataUrl;
  const image = dataUrl ? cachedImage(dataUrl) : null;
  if (!dataUrl || !image) return null;
  const format = dataUrl.startsWith('data:image/jpeg') ? 'jpeg' : 'png';
  const { crop, pixelWidth, pixelHeight } = item;
  // Shown whole and not resampled: the uploaded file goes in unchanged.
  if (
    crop.x === 0 &&
    crop.y === 0 &&
    crop.width === image.naturalWidth &&
    crop.height === image.naturalHeight &&
    pixelWidth === image.naturalWidth &&
    pixelHeight === image.naturalHeight
  ) {
    return { format, bytes: dataUrlBytes(dataUrl) };
  }
  const canvas = document.createElement('canvas');
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no 2d context');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, pixelWidth, pixelHeight);
  return { format, bytes: await canvasBytes(canvas, format) };
}

/** A copy of a renderer's picture (its canvas is redrawn, and gone once it is disposed). */
function copyOf(drawn: HTMLCanvasElement): HTMLCanvasElement {
  const picture = document.createElement('canvas');
  picture.width = drawn.width;
  picture.height = drawn.height;
  picture.getContext('2d')?.drawImage(drawn, 0, 0);
  return picture;
}

/**
 * A chosen collar template's sheet for page 2: `frame` (the picture's area on the sheet), at
 * print resolution; printed as designed. Null without a template.
 */
function collarSheetPicture(
  design: Design,
  sheet: CollarSheet,
  frame: { x: number; y: number; width: number; height: number },
  pxPerMm: number,
): HTMLCanvasElement | null {
  const { template } = design.collar;
  if (!template) return null;
  const renderer = new LabelRenderer();
  try {
    return copyOf(renderer.drawCollarSheet(design, template, sheet, frame, pxPerMm));
  } finally {
    renderer.dispose();
  }
}

/** A full cover to print: its size, the wine's details and the panel's colour (#rrggbb). */
export interface FullCoverPrint {
  offer: FullCoverOffer;
  panelColor: string;
}

/** The fixed panel's picture. Fails if its text does not fit: never a label without its details. */
async function panelRaster(
  plan: PanelPlan,
  { offer, panelColor }: FullCoverPrint,
): Promise<RasterImage> {
  await loadFonts(panelFontSpecs());
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no 2d context');
  const result = layoutPanel(offer, offer.wine, offer.labelLanguage, canvasMeasurePanel(context));
  if ('problem' in result) throw new Error(`The full cover's panel: ${result.problem}`);
  drawPanelPicture(canvas, result.layout, panelColor, plan);
  return { format: 'png', bytes: await canvasBytes(canvas, 'png') };
}

/**
 * The print PDF of a design. `bottle` is the bottle whose collar page 2 uses: by default the
 * design's own (from the bottle catalog); the admin's "Print from design file" passes the shop's
 * bottle with its collar height. With `fullCover`, the page is the whole full cover: its fixed
 * panel, and the design right of it.
 */
export async function createLabelPdf(
  design: Design,
  options: ExportOptions,
  title: string,
  bottle: BottleShape = bottleShape(design.bottleId),
  fullCover: FullCoverPrint | null = null,
): Promise<LabelPdfResult> {
  await prepareDesign(design);
  const plan = planLabelExport(
    design,
    options,
    (assetId) => {
      const dataUrl = design.assets[assetId]?.dataUrl;
      const image = dataUrl ? cachedImage(dataUrl) : null;
      return image ? { width: image.naturalWidth, height: image.naturalHeight } : null;
    },
    fullCover?.offer ?? null,
  );
  const panel = plan.panel && fullCover ? await panelRaster(plan.panel, fullCover) : null;
  const renderer = new LabelRenderer();
  const rasters = new Map<string, RasterImage>();
  try {
    for (const item of plan.items) {
      if (item.kind === 'shape') continue;
      const raster = await rasterize(item, design, renderer);
      if (raster) rasters.set(item.elementId, raster);
    }
  } finally {
    renderer.dispose();
  }
  const lowResolutionImages = plan.items.filter(
    (item) => item.kind === 'image' && Math.min(item.dpi.x, item.dpi.y) < EXPORT_DPI - 0.5,
  ).length;
  // Page 2: the collar label, if switched on (and the bottle has a collar position).
  const collarPlan = planCollarExport(design, bottle, options);
  let collar: CollarPage | null = null;
  if (collarPlan) {
    const { sheet, frame, pixelWidth, pixelHeight } = collarPlan;
    const pxPerMm = pixelWidth / frame.width;
    const canvas = drawCollarArtwork(
      document.createElement('canvas'),
      design,
      sheet,
      frame,
      pixelWidth,
      pixelHeight,
      collarSheetPicture(design, sheet, frame, pxPerMm),
    );
    collar = {
      plan: collarPlan,
      raster: { format: 'png', bytes: await canvasBytes(canvas, 'png') },
    };
  }
  return { bytes: await writeLabelPdf(plan, rasters, title, collar, panel), lowResolutionImages };
}

export function createCalibrationPdf(t: TFunction): Promise<Uint8Array> {
  const values = {
    square: CALIBRATION_SQUARE_MM,
    ruler: CALIBRATION_RULER_MM,
    cm: CALIBRATION_RULER_MM / 10,
  };
  return writeCalibrationPdf({
    title: t('export:calibration.title'),
    lines: [
      t('export:calibration.line1', values),
      t('export:calibration.line2', values),
      t('export:calibration.line3', values),
    ],
    square: t('export:calibration.square', values),
    ruler: t('export:calibration.ruler', values),
  });
}

// Draws the collar label as a flat picture: its background colour, and its text centred, in the
// label's font (src/collar/defaults.ts). For the 3D preview the picture is the band unrolled
// once around the neck; the PDF draws the printed shape itself (src/export).
import { cssFontFamily } from '../fonts/fonts';
import type { Design } from '../model/schema';
import { collarTextStyle } from './defaults';
import { COLLAR_FRONT_DEGREES, arcApex, type CollarBand } from './geometry';
import type { CollarSheet } from './sheet';
import { wrapSheetOntoBand } from './wrap';

/** The text is at most this share of the band's height... */
export const COLLAR_TEXT_HEIGHT_SHARE = 0.55;
/** ...and at most this share of the width it may use (the front of the bottle). */
export const COLLAR_TEXT_WIDTH_SHARE = 0.85;

export { COLLAR_FRONT_DEGREES } from './geometry';

/** Width of `text` at a font size, in mm (a canvas measures it in the browser). */
export type MeasureText = (text: string, fontSizeMm: number) => number;

/** The collar text's font size in mm: as big as the band allows, smaller if it is long. */
export function collarFontSizeMm(
  text: string,
  bandHeightMm: number,
  maxWidthMm: number,
  measure: MeasureText,
): number {
  if (text.trim() === '') return 0;
  const byHeight = bandHeightMm * COLLAR_TEXT_HEIGHT_SHARE;
  const width = measure(text, byHeight);
  const fitWidth = maxWidthMm * COLLAR_TEXT_WIDTH_SHARE;
  return width > fitWidth ? (byHeight * fitWidth) / width : byHeight;
}

/** The canvas font for the collar text at a pixel size. */
export function collarCanvasFont(design: Design, sizePx: number): string {
  const style = collarTextStyle(design, design.collar.background);
  return `${style.fontStyle} ${style.fontWeight} ${String(sizePx)}px ${cssFontFamily(style.fontFamily)}`;
}

/** A canvas measure for collarFontSizeMm, for the design's collar font. */
export function canvasMeasure(context: CanvasRenderingContext2D, design: Design): MeasureText {
  return (text, fontSizeMm) => {
    // Measured at 100 px and scaled: widths are proportional to the font size.
    context.font = collarCanvasFont(design, 100);
    return (context.measureText(text).width / 100) * fontSizeMm;
  };
}

/**
 * The band unrolled once around the neck (its mean circumference) for the 3D preview: the
 * background colour, and the text in the middle, which the preview turns to the front.
 */
export function drawCollarPicture(
  canvas: HTMLCanvasElement,
  design: Design,
  band: CollarBand,
  pxPerMm: number,
  /**
   * A collar template's whole sheet (RenderLabel.drawCollarSheet, at pxPerMm) and the sheet, if
   * one is chosen: wrapped around the neck (src/collar/wrap.ts).
   */
  sheetPicture: { picture: HTMLCanvasElement; sheet: CollarSheet } | null = null,
): HTMLCanvasElement {
  const aroundMm = Math.PI * (band.bottomRadiusMm + band.topRadiusMm);
  const heightMm = band.topMm - band.bottomMm;
  canvas.width = Math.max(1, Math.round(aroundMm * pxPerMm));
  canvas.height = Math.max(1, Math.round(heightMm * pxPerMm));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no 2d context');
  context.fillStyle = design.collar.background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const { template } = design.collar;
  if (template) {
    if (!sheetPicture) return canvas;
    const { picture, sheet } = sheetPicture;
    const source = picture.getContext('2d')?.getImageData(0, 0, picture.width, picture.height);
    if (!source) return canvas;
    const target = context.getImageData(0, 0, canvas.width, canvas.height);
    wrapSheetOntoBand(target, source, { sheet, band, pxPerMm });
    context.putImageData(target, 0, 0);
    return canvas;
  }
  const { text } = design.collar;
  // From the front, about a third of a round neck is in view: the text stays there.
  const frontMm = (aroundMm * COLLAR_FRONT_DEGREES) / 360;
  const sizeMm = collarFontSizeMm(text, heightMm, frontMm, canvasMeasure(context, design));
  if (sizeMm > 0) {
    context.font = collarCanvasFont(design, sizeMm * pxPerMm);
    context.fillStyle = collarTextStyle(design, design.collar.background).color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, canvas.width / 2, canvas.height / 2);
  }
  return canvas;
}

/** Where the collar's print picture lies on the collar sheet, in the sheet's coordinates. */
export interface PictureFrame {
  /** The picture's top-left corner and size in mm. */
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * The collar for print (page 2 of the label PDF): its background over the whole picture (which
 * the PDF cuts to the shape plus bleed), and a collar template's sheet as designed, or the
 * automatic collar's text centred on the front. On a ring segment that text follows the arc, so
 * it stands straight on the bottle's cone.
 */
export function drawCollarArtwork(
  canvas: HTMLCanvasElement,
  design: Design,
  sheet: CollarSheet,
  frame: PictureFrame,
  pixelWidth: number,
  pixelHeight: number,
  /**
   * A collar template's sheet (RenderLabel.drawCollarSheet) for exactly this picture's frame and
   * scale, if one is chosen: printed as designed.
   */
  sheetPicture: HTMLCanvasElement | null = null,
): HTMLCanvasElement {
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no 2d context');
  const pxPerMm = pixelWidth / frame.width;
  context.fillStyle = design.collar.background;
  context.fillRect(0, 0, pixelWidth, pixelHeight);
  if (design.collar.template) {
    if (sheetPicture) context.drawImage(sheetPicture, 0, 0);
    return canvas;
  }
  const { text } = design.collar;
  if (text.trim() === '') return canvas;
  // From here on in the pattern's millimetres (patternOutline): the sheet's 0, 0 lies at its origin.
  const { pattern } = sheet;
  context.scale(pxPerMm, pxPerMm);
  context.translate(-(frame.x + sheet.origin.x), -(frame.y + sheet.origin.y));
  context.fillStyle = collarTextStyle(design, design.collar.background).color;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const measure = canvasMeasure(context, design);

  if (pattern.kind === 'strip') {
    const frontMm = (pattern.widthMm * COLLAR_FRONT_DEGREES) / 360;
    const sizeMm = collarFontSizeMm(text, pattern.heightMm, frontMm, measure);
    context.font = collarCanvasFont(design, sizeMm);
    context.fillText(text, pattern.widthMm / 2, pattern.heightMm / 2);
    return canvas;
  }
  const apex = arcApex(pattern);
  const radius = (pattern.outerRadiusMm + pattern.innerRadiusMm) / 2;
  const frontMm = (radius * pattern.angle * COLLAR_FRONT_DEGREES) / 360;
  const sizeMm = collarFontSizeMm(
    text,
    pattern.outerRadiusMm - pattern.innerRadiusMm,
    frontMm,
    measure,
  );
  context.font = collarCanvasFont(design, sizeMm);
  // Letter by letter along the middle of the band, centred on the front (straight down).
  // Whole characters (an accent or emoji made of several code points stays one letter).
  const letters = Array.from(
    new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text),
    (part) => part.segment,
  );
  const widths = letters.map((letter) => context.measureText(letter).width);
  const total = widths.reduce((sum, width) => sum + width, 0);
  let along = -total / 2;
  letters.forEach((letter, index) => {
    const width = widths[index] ?? 0;
    const phi = (along + width / 2) / radius;
    along += width;
    context.save();
    context.translate(apex.x + radius * Math.sin(phi), apex.y + radius * Math.cos(phi));
    // Upright towards the cone's tip, which is up on the bottle.
    context.rotate(-phi);
    context.fillText(letter, 0, 0);
    context.restore();
  });
  return canvas;
}

/**
 * The seal's picture for the 3D preview: its circle in the collar's background colour with the
 * sheet's picture over it (the template's elements there, and the shopper's photo), transparent
 * outside the circle. `sheetPicture` is the whole sheet at pxPerMm.
 */
export function drawSealPicture(
  canvas: HTMLCanvasElement,
  background: string,
  sheetPicture: HTMLCanvasElement,
  sheet: CollarSheet,
  pxPerMm: number,
): HTMLCanvasElement {
  const size = Math.max(1, Math.round(sheet.seal.diameterMm * pxPerMm));
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no 2d context');
  const radius = size / 2;
  context.clearRect(0, 0, size, size);
  context.save();
  context.beginPath();
  context.arc(radius, radius, radius, 0, 2 * Math.PI);
  context.clip();
  context.fillStyle = background;
  context.fillRect(0, 0, size, size);
  const left = (sheet.seal.centre.x - sheet.seal.diameterMm / 2) * pxPerMm;
  const top = (sheet.seal.centre.y - sheet.seal.diameterMm / 2) * pxPerMm;
  context.drawImage(sheetPicture, left, top, size, size, 0, 0, size, size);
  context.restore();
  return canvas;
}

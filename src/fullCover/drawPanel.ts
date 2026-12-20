// Draws a full cover's fixed panel (panelLayout.ts) on a canvas: for the editor, the preview and
// the PDF alike. The shopper chooses only the panel's colour; the spine's colour follows from it.
import { contrastRatio } from '../collar/defaults';
import { cssFontFamily } from '../fonts/fonts';
import type { MeasurePanelText, PanelFont, PanelLayout, PanelText } from './panelLayout';

const PAPER = '#ffffff';
const INK = '#1f1b1a';
const RULE = '#c9c4c2';
const STRONG_RULE = '#8a8482';
const RULE_WIDTH_MM = 0.26;
const BOX_RADIUS_MM = 2.6;

/** WCAG: large text, which the spine is. */
const SPINE_MIN_CONTRAST = 3;
/** The spine's tint starts at this lightness and goes towards white or black until it is readable. */
const LIGHT_TINT = 0.85;
const DARK_TINT = 0.2;
const TINT_STEPS = 8;
const LIGHT_TINT_SATURATION = 0.85;
const GREY_SATURATION = 0.15;

/**
 * All type is set and measured at this size and scaled to its own, so the lines break and end alike
 * on screen and in print, also with a font whose letters change with the pixel size (an optical size,
 * as Inter had until 2026-12-20).
 */
const FONT_PX = 14;

const canvasFont = ({ family, weight }: Pick<PanelFont, 'family' | 'weight'>) =>
  `normal ${String(weight)} ${String(FONT_PX)}px ${cssFontFamily(family)}`;

/** The fonts to load (src/render/fonts.ts) before the panel is measured or drawn. */
export function panelFontSpecs(): string[] {
  return [
    ...[400, 600, 700].map((weight) => canvasFont({ family: 'Inter', weight })),
    canvasFont({ family: 'Outfit', weight: 800 }),
  ];
}

/** Measures for layoutPanel, once the fonts are loaded. */
export function canvasMeasurePanel(context: CanvasRenderingContext2D): MeasurePanelText {
  return (text, font) => {
    context.font = canvasFont(font);
    return (context.measureText(text).width / FONT_PX) * font.sizeMm;
  };
}

/** Hue (0 to 6) and saturation (0 to 1) of a #rrggbb colour. */
function hueAndSaturation(hex: string): { hue: number; saturation: number } {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map(
    (from) => parseInt(hex.slice(from, from + 2), 16) / 255,
  );
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  if (range === 0) return { hue: 0, saturation: 0 };
  const hue =
    max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return { hue, saturation: range / (1 - Math.abs(2 * max - range - 1)) };
}

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const reach = saturation * Math.min(lightness, 1 - lightness);
  const channel = (offset: number) => {
    const k = (offset + hue * 2) % 12;
    const value = lightness - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

/** A light tint of the panel's colour on a dark panel, a dark one on a light panel. */
export function spineColor(panelColor: string): string {
  const { hue, saturation } = hueAndSaturation(panelColor);
  const light = contrastRatio('#ffffff', panelColor) >= contrastRatio('#000000', panelColor);
  // A clear tint on a coloured panel; a grey one stays grey.
  const tintSaturation =
    light && saturation > GREY_SATURATION
      ? Math.max(saturation, LIGHT_TINT_SATURATION)
      : saturation;
  for (let step = 0; step < TINT_STEPS; step++) {
    const towardsEnd = step / TINT_STEPS;
    const lightness = light
      ? LIGHT_TINT + (1 - LIGHT_TINT) * towardsEnd
      : DARK_TINT * (1 - towardsEnd);
    const tint = hslToHex(hue, tintSaturation, lightness);
    if (contrastRatio(tint, panelColor) >= SPINE_MIN_CONTRAST) return tint;
  }
  // White or black always has at least 4.5:1, whichever is further from the colour.
  return light ? '#ffffff' : '#000000';
}

/** Draws in units of FONT_PX-type: `sizeMm` high type with its baseline's start at the origin. */
function scaledToType(
  context: CanvasRenderingContext2D,
  font: PanelFont,
  pxPerMm: number,
  draw: () => void,
): void {
  const scale = (font.sizeMm * pxPerMm) / FONT_PX;
  context.save();
  context.scale(scale, scale);
  context.font = canvasFont(font);
  draw();
  context.restore();
}

function drawText(context: CanvasRenderingContext2D, text: PanelText, pxPerMm: number): void {
  context.save();
  context.translate(text.x * pxPerMm, text.baseline * pxPerMm);
  scaledToType(context, text, pxPerMm, () => {
    if (text.letterSpacingEm === 0) {
      context.fillText(text.text, 0, 0);
      return;
    }
    // Letter by letter: not every browser's canvas knows letterSpacing.
    let x = 0;
    for (const letter of text.text) {
      context.fillText(letter, x, 0);
      x += context.measureText(letter).width + text.letterSpacingEm * FONT_PX;
    }
  });
  context.restore();
}

function roundedBox(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
  context.fill();
}

/**
 * The whole panel with its bleed (left, top and bottom) as a picture of exactly this pixel size,
 * for the PDF.
 */
export function drawPanelPicture(
  canvas: HTMLCanvasElement,
  layout: PanelLayout,
  panelColor: string,
  {
    pixelWidth,
    pixelHeight,
    bleedMm,
  }: { pixelWidth: number; pixelHeight: number; bleedMm: number },
): HTMLCanvasElement {
  canvas.width = pixelWidth;
  canvas.height = pixelHeight;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('no 2d context');
  // First every pixel: the size is rounded up, so the last ones may be covered only in part.
  context.fillStyle = panelColor;
  context.fillRect(0, 0, pixelWidth, pixelHeight);
  const pxPerMm = pixelWidth / (layout.size.widthMm + bleedMm);
  context.save();
  context.translate(bleedMm * pxPerMm, bleedMm * pxPerMm);
  drawPanel(context, layout, panelColor, { pxPerMm, bleedMm });
  context.restore();
  return canvas;
}

/**
 * Draws the panel with its top left corner (without bleed) at the context's origin. The bleed is
 * added on the left, top and bottom; on the right, the design area begins.
 */
export function drawPanel(
  context: CanvasRenderingContext2D,
  layout: PanelLayout,
  panelColor: string,
  { pxPerMm, bleedMm = 0 }: { pxPerMm: number; bleedMm?: number },
): void {
  const px = (mm: number) => mm * pxPerMm;
  const { size, box, spine } = layout;
  context.save();
  context.fillStyle = panelColor;
  context.fillRect(
    px(-bleedMm),
    px(-bleedMm),
    px(size.widthMm + bleedMm),
    px(size.heightMm + 2 * bleedMm),
  );
  context.fillStyle = PAPER;
  roundedBox(context, px(box.x), px(box.y), px(box.widthMm), px(box.heightMm), px(BOX_RADIUS_MM));
  for (const rule of layout.rules) {
    context.fillStyle = rule.strong ? STRONG_RULE : RULE;
    context.fillRect(
      px(rule.x),
      px(rule.y - RULE_WIDTH_MM / 2),
      px(rule.widthMm),
      px(RULE_WIDTH_MM),
    );
  }
  context.fillStyle = INK;
  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  for (const text of layout.texts) drawText(context, text, pxPerMm);

  // The spine reads from bottom to top, its capitals in the middle of the strip.
  context.translate(px(spine.centerX), px(spine.centerY));
  context.rotate(-Math.PI / 2);
  context.fillStyle = spineColor(panelColor);
  context.textAlign = 'center';
  scaledToType(context, spine, pxPerMm, () => {
    context.fillText(spine.text, 0, FONT_PX * 0.35);
  });
  context.restore();
}

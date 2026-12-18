// An empty photo spot on screen (docs/specs/editor.md, "Photo spots"): its outline, and in it, in
// the editor, a camera over "Upload your photo"; in the 3D preview and the template pictures,
// where there is no text and nothing to click, a couple clinking wine glasses with a small heart
// above. Both drawn for this app (LICENSES.md). Only on screen. The PDF never draws it (LabelRenderer.drawElement).
import type { ImageElement } from '../model/schema';
import { clipPath, tracePath, type PathCommand } from './clip';

/** The placeholder's colours: a warm grey area, a darker dashed edge, its figure and text. */
export const SPOT_COLORS = { fill: '#ebe4d8', edge: '#8a8178', ink: '#5f574e' };

/** The part of the drawing's own coordinates that the figure fills. */
export const FIGURE_BOX = { x: 16, y: 40, width: 168, height: 113 };

/** The figure's line width, in the drawing's coordinates. */
const LINE_WIDTH = 2.6;
const EYE_RADIUS = 2.4;

/** The figure: lines (SVG path data, with an x offset), eyes, and the wine in the two glasses. */
export const PHOTO_SPOT_FIGURE: {
  lines: { d: string; dx: number }[];
  eyes: { x: number; y: number }[];
  wine: string[];
} = {
  lines: [
    // The woman: face, hair over her head, long hair on both sides, fringe, smile, shoulder.
    ...[
      'M58 95C45 95 37 85 38 73C39 60 48 52 59 53C70 54 78 63 77 75C76 87 69 95 58 95',
      'M38 74C34 56 45 44 59 44C73 44 83 55 79 73',
      'M38 72C33 92 38 110 30 132C37 131 42 124 43 116',
      'M79 72C82 90 80 104 84 118',
      'M44 60C51 64 60 62 66 55',
      'M51 82C54 86 60 86 63 82',
      'M58 95V102C45 106 37 122 35 150',
    ].map((d) => ({ d, dx: -10 })),
    // The man: face, short hair, fringe, smile, shoulder.
    ...[
      'M142 95C129 95 121 85 122 73C123 60 132 52 143 53C154 54 162 64 161 76C160 88 153 95 142 95',
      'M123 66C126 56 133 50 141 50C147 46 154 50 156 54C160 56 162 62 161 68',
      'M133 54C136 58 141 59 146 57',
      'M136 82C139 86 145 86 148 82',
      'M142 95V102C155 106 163 122 165 150',
    ].map((d) => ({ d, dx: 10 })),
    // A small heart above, their arms, and the two glasses (bowl, stem, foot) they clink.
    ...[
      'M100 66C97 63 94 61 94 58C94 56 96 55 97.5 55.5C99 56 100 57 100 58C100 57 101 56 102.5 55.5C104 55 106 56 106 58C106 61 103 63 100 66Z',
      'M48 102C58 111 74 114 82.8 108.2',
      'M152 102C142 111 126 114 117.2 108.2',
      'M81.3 75.8C75.8 88.6 78.3 97.6 85 99.2C91.7 100.9 98.1 94.2 99.2 80.3Z',
      'M85 99.2L80.8 116',
      'M74.1 114.3L87.5 117.6',
      'M100.8 80.3C101.9 94.2 108.3 100.9 115 99.2C121.7 97.6 124.2 88.6 118.7 75.8Z',
      'M115 99.2L119.2 116',
      'M112.5 117.6L125.9 114.3',
    ].map((d) => ({ d, dx: 0 })),
  ],
  eyes: [
    { x: 41, y: 72 },
    { x: 54, y: 72 },
    { x: 146, y: 72 },
    { x: 159, y: 72 },
  ],
  wine: [
    'M78.5 84.6C76.7 92.4 79.4 97.8 85 99.2C90.6 100.6 95.5 97.1 97.6 89.4Z',
    'M102.4 89.4C104.5 97.1 109.4 100.6 115 99.2C120.6 97.8 123.3 92.4 121.5 84.6Z',
  ],
};

/** The camera over the text in the editor (the owner's choice of 2026-12-18). */
export const CAMERA_BOX = { x: 0, y: 0, width: 128, height: 104 };
const CAMERA_LINE_WIDTH = 5;

/** A circle as four curves. */
function circle(cx: number, cy: number, r: number): string {
  const k = 0.5523 * r;
  return (
    `M${String(cx + r)} ${String(cy)}` +
    `C${String(cx + r)} ${String(cy + k)} ${String(cx + k)} ${String(cy + r)} ${String(cx)} ${String(cy + r)}` +
    `C${String(cx - k)} ${String(cy + r)} ${String(cx - r)} ${String(cy + k)} ${String(cx - r)} ${String(cy)}` +
    `C${String(cx - r)} ${String(cy - k)} ${String(cx - k)} ${String(cy - r)} ${String(cx)} ${String(cy - r)}` +
    `C${String(cx + k)} ${String(cy - r)} ${String(cx + r)} ${String(cy - k)} ${String(cx + r)} ${String(cy)}Z`
  );
}

export const CAMERA_LINES: readonly string[] = [
  // The body, with the viewfinder's bump over the lens.
  'M16 30L36 30C39 30 41 29 42 26L45 19C46 16 48 15 51 15L73 15C76 15 78 16 79 19L82 26C83 29 85 30 88 30L108 30C116 30 121 35 121 43L121 88C121 96 116 101 108 101L16 101C8 101 3 96 3 88L3 43C3 35 8 30 16 30Z',
  // The lens, and the light on its glass.
  circle(62, 64, 24),
  'M49 64C49 57 55 51 62 51',
  // A light on the body.
  'M102 46L106 46',
  // The flash.
  'M95 17L95 5',
  'M104 20L113 11',
];

interface SpotLayout {
  figure: { x: number; y: number; width: number; height: number };
  /** The text's top and size, or null: no text, or no room for it. */
  label: { y: number; fontSize: number } | null;
}

const LINE_HEIGHT = 1.2;
/** The figure's height, at most, as a share of the spot's; less where the text needs the room. */
const FIGURE_SHARE = 0.55;

const usualFontSize = (width: number, height: number) =>
  Math.max(9, Math.min(16, Math.min(width, height) * 0.1));

/** Where the figure and the text (`lines` lines of it) go in a spot of width × height pixels. */
export function photoSpotLayout(
  width: number,
  height: number,
  withLabel: boolean,
  {
    lines = 1,
    fontSize = usualFontSize(width, height),
    figureShare = FIGURE_SHARE,
    box = FIGURE_BOX,
    acrossShare = 0.8,
    aboveShare = 0.5,
  } = {},
): SpotLayout {
  const scale = Math.min((width * acrossShare) / box.width, (height * figureShare) / box.height);
  const figureWidth = box.width * scale;
  const figureHeight = box.height * scale;
  const gap = fontSize * 0.5;
  const textHeight = gap + fontSize * LINE_HEIGHT * lines;
  const hasLabel = withLabel && figureHeight + textHeight <= height;
  const y = (height - figureHeight - (hasLabel ? textHeight : 0)) * aboveShare;
  return {
    figure: { x: (width - figureWidth) / 2, y, width: figureWidth, height: figureHeight },
    label: hasLabel ? { y: y + figureHeight + gap, fontSize } : null,
  };
}

type Measure = (text: string, fontSize: number) => number;

/** The words in this many lines, as even as possible (the widest line as narrow as can be). */
function splitLines(words: string[], count: number, width: (line: string) => number): string[] {
  if (count <= 1) return [words.join(' ')];
  let best: string[] = [];
  let bestWidth = Infinity;
  for (let first = 1; first <= words.length - count + 1; first++) {
    const lines = [
      words.slice(0, first).join(' '),
      ...splitLines(words.slice(first), count - 1, width),
    ];
    const widest = Math.max(...lines.map(width));
    if (widest < bestWidth) {
      best = lines;
      bestWidth = widest;
    }
  }
  return best;
}

/** How wide the spot's outline is between two heights, with a little room at its edge. */
function roomAcross(
  clip: ImageElement['style']['clip'],
  width: number,
  height: number,
  top: number,
  bottom: number,
): number {
  const at = (y: number) => {
    if (clip === 'ellipse') return width * Math.sqrt(Math.max(0, 1 - ((2 * y) / height - 1) ** 2));
    return width;
  };
  return Math.min(at(top), at(bottom)) * 0.94;
}

interface FittedSpot {
  figure: SpotLayout['figure'];
  label: { y: number; fontSize: number; lineHeight: number; lines: string[] } | null;
}

/** The camera is smaller than the couple, its text larger. */
const CAMERA = { box: CAMERA_BOX, acrossShare: 0.42 };
/** In a box a little above its middle, as a template may lay its texts over the lower part. */
const ABOVE_IN_BOX = 0.4;

/**
 * The camera and the text in a spot of this outline: the text on one to three lines. Where it does
 * not fit, the text gets smaller (11 px), then the camera, then the text again (9 px); without
 * any room, only the camera is there.
 */
export function fitPhotoSpot(
  clip: ImageElement['style']['clip'],
  width: number,
  height: number,
  text: string,
  measure: Measure,
): FittedSpot {
  const words = text.split(/\s+/).filter(Boolean);
  const camera = {
    ...CAMERA,
    aboveShare: clip === 'ellipse' || clip === 'arch' ? 0.5 : ABOVE_IN_BOX,
  };
  const usual = Math.max(9, Math.min(22, Math.min(width, height) * 0.1));
  for (const smallest of words.length > 0 ? [11, 9] : []) {
    for (const figureShare of [0.42, 0.34, 0.26]) {
      for (let fontSize = usual; fontSize >= Math.min(smallest, usual); fontSize -= 1) {
        for (let count = 1; count <= Math.min(3, words.length); count++) {
          const options = { ...camera, lines: count, fontSize, figureShare };
          const { figure, label } = photoSpotLayout(width, height, true, options);
          if (!label) continue;
          const lineHeight = fontSize * LINE_HEIGHT;
          const lines = splitLines(words, count, (line) => measure(line, fontSize));
          const fits = lines.every((line, index) => {
            const top = label.y + index * lineHeight;
            const room = roomAcross(clip, width, height, top, top + fontSize);
            return measure(line, fontSize) <= room;
          });
          if (fits) return { figure, label: { ...label, lineHeight, lines } };
        }
      }
    }
  }
  return { figure: photoSpotLayout(width, height, false, camera).figure, label: null };
}

/**
 * Draws an empty photo spot in its box of width × height pixels: with a `text`, the camera over it
 * (if there is room); without, the couple.
 */
export function drawPhotoSpot(
  context: CanvasRenderingContext2D,
  clip: ImageElement['style']['clip'],
  width: number,
  height: number,
  text = '',
): void {
  const outline: PathCommand[] = clipPath(clip, width, height) ?? [
    ['M', 0, 0],
    ['L', width, 0],
    ['L', width, height],
    ['L', 0, height],
    ['Z'],
  ];
  const font = (fontSize: number) => `600 ${String(fontSize)}px system-ui, sans-serif`;
  context.save();
  const camera = text !== '';
  const layout: FittedSpot = camera
    ? fitPhotoSpot(clip, width, height, text, (line, fontSize) => {
        context.font = font(fontSize);
        return context.measureText(line).width;
      })
    : { figure: photoSpotLayout(width, height, false).figure, label: null };
  context.restore();
  // Thinner lines and dashes in a small picture.
  const unit = Math.min(1, Math.min(width, height) / 120);
  context.save();
  context.beginPath();
  tracePath(context, outline);
  context.fillStyle = SPOT_COLORS.fill;
  context.fill();
  context.strokeStyle = SPOT_COLORS.edge;
  context.lineWidth = Math.max(0.75, 1.5 * unit);
  context.setLineDash([6 * unit, 4 * unit]);
  context.stroke();
  context.setLineDash([]);

  if (layout.label) {
    const { y, lineHeight } = layout.label;
    context.fillStyle = SPOT_COLORS.ink;
    context.font = font(layout.label.fontSize);
    context.textAlign = 'center';
    context.textBaseline = 'top';
    layout.label.lines.forEach((line, index) => {
      context.fillText(line, width / 2, y + index * lineHeight);
    });
  }

  const box = camera ? CAMERA_BOX : FIGURE_BOX;
  const scale = layout.figure.width / box.width;
  context.translate(layout.figure.x, layout.figure.y);
  context.scale(scale, scale);
  context.translate(-box.x, -box.y);
  context.strokeStyle = SPOT_COLORS.ink;
  context.fillStyle = SPOT_COLORS.ink;
  // At least 0.8 pixels wide, so that it stays visible in the gallery.
  context.lineWidth = Math.max(camera ? CAMERA_LINE_WIDTH : LINE_WIDTH, 0.8 / scale);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  if (camera) {
    for (const d of CAMERA_LINES) context.stroke(new Path2D(d));
    context.restore();
    return;
  }
  const alpha = context.globalAlpha;
  context.globalAlpha = alpha * 0.35;
  for (const wine of PHOTO_SPOT_FIGURE.wine) context.fill(new Path2D(wine));
  context.globalAlpha = alpha;
  for (const { d, dx } of PHOTO_SPOT_FIGURE.lines) {
    context.translate(dx, 0);
    context.stroke(new Path2D(d));
    context.translate(-dx, 0);
  }
  for (const eye of PHOTO_SPOT_FIGURE.eyes) {
    context.beginPath();
    context.arc(eye.x, eye.y, EYE_RADIUS, 0, 2 * Math.PI);
    context.fill();
  }
  context.restore();
}

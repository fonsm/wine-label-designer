// An empty photo spot on screen (docs/specs/editor.md, "Photo spots"): its outline, and in it a
// couple clinking wine glasses, a small heart above, drawn for this app (LICENSES.md). Only on screen: in the editor, the 3D
// preview and the template pictures. The PDF never draws it (LabelRenderer.drawElement).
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

interface SpotLayout {
  figure: { x: number; y: number; width: number; height: number };
  /** The text's top and size, or null: no text, or no room for it. */
  label: { y: number; fontSize: number } | null;
}

/** Where the figure and the text go in a spot of width × height pixels. */
export function photoSpotLayout(width: number, height: number, withLabel: boolean): SpotLayout {
  const scale = Math.min((width * 0.8) / FIGURE_BOX.width, (height * 0.55) / FIGURE_BOX.height);
  const figureWidth = FIGURE_BOX.width * scale;
  const figureHeight = FIGURE_BOX.height * scale;
  const fontSize = Math.max(9, Math.min(16, Math.min(width, height) * 0.1));
  const gap = fontSize * 0.5;
  const hasLabel = withLabel && figureHeight + gap + fontSize * 1.2 <= height;
  const y = (height - figureHeight - (hasLabel ? gap + fontSize * 1.2 : 0)) / 2;
  return {
    figure: { x: (width - figureWidth) / 2, y, width: figureWidth, height: figureHeight },
    label: hasLabel ? { y: y + figureHeight + gap, fontSize } : null,
  };
}

/** Draws an empty photo spot in its box of width × height pixels, with `label` if there is room. */
export function drawPhotoSpot(
  context: CanvasRenderingContext2D,
  clip: ImageElement['style']['clip'],
  width: number,
  height: number,
  label = '',
): void {
  const outline: PathCommand[] = clipPath(clip, width, height) ?? [
    ['M', 0, 0],
    ['L', width, 0],
    ['L', width, height],
    ['L', 0, height],
    ['Z'],
  ];
  const layout = photoSpotLayout(width, height, label !== '');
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
    context.fillStyle = SPOT_COLORS.ink;
    context.font = `${String(layout.label.fontSize)}px system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'top';
    context.fillText(label, width / 2, layout.label.y);
  }

  const scale = layout.figure.width / FIGURE_BOX.width;
  context.translate(layout.figure.x, layout.figure.y);
  context.scale(scale, scale);
  context.translate(-FIGURE_BOX.x, -FIGURE_BOX.y);
  context.strokeStyle = SPOT_COLORS.ink;
  context.fillStyle = SPOT_COLORS.ink;
  // At least 0.8 pixels wide, so that it stays visible in the gallery.
  context.lineWidth = Math.max(LINE_WIDTH, 0.8 / scale);
  context.lineCap = 'round';
  context.lineJoin = 'round';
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

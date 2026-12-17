// Quality spike for "Photo to drawing" (spike.html). Development only, not shipped: English
// texts for the owner, no i18next. Also used by scripts/drawing-spike-timing.mjs.
import {
  BLEED_MM,
  EXPORT_DPI,
  LABEL_HEIGHT_MM,
  LABEL_WIDTH_MM,
  type LabelSize,
} from '../print/geometry';
import {
  DRAWING_DETAILS,
  judgeDrawing,
  makeDrawing,
  printPixelSize,
  type DrawingDetail,
  type LineColour,
  type RgbaImage,
} from './filter';

const MM_PER_INCH = 25.4;

function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`#${id} missing`);
  return found;
}

const widthInput = element('width-mm', HTMLInputElement);
const heightInput = element('height-mm', HTMLInputElement);
const paperInput = element('paper', HTMLInputElement);
const lineInput = element('line', HTMLInputElement);
const results = element('results', HTMLDivElement);
const summary = element('summary', HTMLDivElement);
const printSheet = element('print-sheet', HTMLDivElement);

// Default: the whole standard label with bleed, the size named in the performance budget.
widthInput.value = String(LABEL_WIDTH_MM + 2 * BLEED_MM);
heightInput.value = String(LABEL_HEIGHT_MM + 2 * BLEED_MM);

const timings: number[] = [];

function printedSize(): LabelSize {
  return { widthMm: Number(widthInput.value), heightMm: Number(heightInput.value) };
}

function lineColour(): LineColour {
  const hex = lineInput.value;
  return {
    r: Number.parseInt(hex.slice(1, 3), 16),
    g: Number.parseInt(hex.slice(3, 5), 16),
    b: Number.parseInt(hex.slice(5, 7), 16),
  };
}

/** Decodes a photo and scales it to its print size, as the feature will. */
async function photoAtPrintSize(source: Blob): Promise<RgbaImage> {
  const bitmap = await createImageBitmap(source);
  try {
    const size = printPixelSize(bitmap, printedSize());
    const canvas = new OffscreenCanvas(size.width, size.height);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No 2D context');
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    return context.getImageData(0, 0, size.width, size.height);
  } finally {
    bitmap.close();
  }
}

function toCanvas(image: RgbaImage): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')?.putImageData(new ImageData(image.data, image.width, image.height), 0, 0);
  return canvas;
}

function timed<T>(run: () => T): { value: T; ms: number } {
  const start = performance.now();
  const value = run();
  return { value, ms: performance.now() - start };
}

async function addPhoto(file: File): Promise<void> {
  const section = document.createElement('section');
  section.className = 'photo';
  const title = document.createElement('h2');
  section.append(title);
  results.append(section);

  const photo = await photoAtPrintSize(file);
  title.textContent = `${file.name}: ${String(photo.width)} × ${String(photo.height)} px`;
  section.append(figure(toCanvas(photo), 'Photo (at print size)'));

  for (const detail of DRAWING_DETAILS) {
    // Give the page a chance to paint between the levels.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const { value: drawing, ms } = timed(() => makeDrawing(photo, detail, lineColour()));
    timings.push(ms);
    const verdict = judgeDrawing(drawing);
    section.append(drawingFigure(drawing, `${file.name} – ${detail}`, detail, ms, verdict));
  }
  updateSummary();
}

function figure(canvas: HTMLCanvasElement, caption: string): HTMLElement {
  const container = document.createElement('figure');
  const text = document.createElement('figcaption');
  text.textContent = caption;
  container.append(canvas, text);
  return container;
}

function drawingFigure(
  drawing: RgbaImage,
  name: string,
  detail: DrawingDetail,
  ms: number,
  verdict: ReturnType<typeof judgeDrawing>,
): HTMLElement {
  const canvas = toCanvas(drawing);
  const container = figure(canvas, '');
  const caption = container.querySelector('figcaption');
  if (!caption) return container;
  caption.textContent = `${detail}: ${ms.toFixed(0)} ms `;
  if (verdict !== 'ok') {
    const warning = document.createElement('span');
    warning.className = 'warn';
    warning.textContent = verdict === 'empty' ? '(almost empty) ' : '(almost black) ';
    caption.append(warning);
  }
  const tick = document.createElement('label');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.addEventListener('change', () => {
    togglePrint(canvas, name, box.checked);
  });
  tick.append(box, ' print');
  caption.append(tick);
  return container;
}

const printed = new Map<string, HTMLCanvasElement>();

function togglePrint(source: HTMLCanvasElement, name: string, on: boolean): void {
  printed.get(name)?.remove();
  printed.delete(name);
  if (!on) return;
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  copy.getContext('2d')?.drawImage(source, 0, 0);
  // True print size: the pixels at the export resolution.
  copy.style.width = `${String((source.width / EXPORT_DPI) * MM_PER_INCH)}mm`;
  copy.style.height = `${String((source.height / EXPORT_DPI) * MM_PER_INCH)}mm`;
  copy.title = name;
  printSheet.append(copy);
  printed.set(name, copy);
}

function updateSummary(): void {
  const sorted = [...timings].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const max = sorted.at(-1) ?? 0;
  summary.textContent = `${String(timings.length)} drawings · median ${median.toFixed(0)} ms · slowest ${max.toFixed(0)} ms (main thread, this computer)`;
}

async function addFiles(files: Iterable<File>): Promise<void> {
  for (const file of files) await addPhoto(file);
}

element('files', HTMLInputElement).addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  void addFiles(input.files ?? []);
});
const drop = element('drop', HTMLDivElement);
drop.addEventListener('dragover', (event) => {
  event.preventDefault();
});
drop.addEventListener('drop', (event) => {
  event.preventDefault();
  void addFiles(event.dataTransfer?.files ?? []);
});
paperInput.addEventListener('input', () => {
  document.body.style.setProperty('--paper', paperInput.value);
});
element('print', HTMLButtonElement).addEventListener('click', () => {
  window.print();
});

/** A repeatable stand-in photo for the timing script: gradients, shapes and fine noise. */
function syntheticPhoto(width: number, height: number): RgbaImage {
  const data = new Uint8ClampedArray(width * height * 4);
  let seed = 7;
  const random = (): number => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const wave = 60 * Math.sin(x / 40) * Math.cos(y / 55);
      const ring = Math.hypot(x - width / 2, y - height / 2) % 180 < 90 ? 40 : -40;
      const noise = (random() - 0.5) * 30;
      data[i] = 140 + wave + ring + noise;
      data[i + 1] = 120 + wave - ring / 2 + noise;
      data[i + 2] = 100 - wave + noise;
      data[i + 3] = 255;
    }
  return { width, height, data };
}

interface BenchResult {
  width: number;
  height: number;
  /** Per detail level: filter time and the time to encode the PNG asset, in ms. */
  levels: { detail: DrawingDetail; filterMs: number; pngMs: number; verdict: string }[];
}

/** For scripts/drawing-spike-timing.mjs: times each level on a label-size photo. */
async function bench(photoDataUrl?: string): Promise<BenchResult> {
  let photo: RgbaImage;
  if (photoDataUrl) {
    // A data: URL, decoded locally (no request leaves the browser).
    photo = await photoAtPrintSize(await (await fetch(photoDataUrl)).blob());
  } else {
    // A camera-sized photo scaled to the printed size, as in the feature.
    const size = printPixelSize({ width: 4000, height: 6000 }, printedSize());
    photo = syntheticPhoto(size.width, size.height);
  }
  const levels: BenchResult['levels'] = [];
  for (const detail of DRAWING_DETAILS) {
    const { value: drawing, ms: filterMs } = timed(() => makeDrawing(photo, detail));
    const start = performance.now();
    const canvas = new OffscreenCanvas(drawing.width, drawing.height);
    canvas
      .getContext('2d')
      ?.putImageData(new ImageData(drawing.data, drawing.width, drawing.height), 0, 0);
    await canvas.convertToBlob({ type: 'image/png' });
    levels.push({
      detail,
      filterMs,
      pngMs: performance.now() - start,
      verdict: judgeDrawing(drawing),
    });
  }
  return { width: photo.width, height: photo.height, levels };
}

/** For scripts/drawing-spike-timing.mjs --sheets: the photo and its 3 drawings side by side. */
async function sheet(photoDataUrl: string): Promise<string> {
  const photo = await photoAtPrintSize(await (await fetch(photoDataUrl)).blob());
  const tiles = [photo, ...DRAWING_DETAILS.map((detail) => makeDrawing(photo, detail))];
  const canvas = document.createElement('canvas');
  canvas.width = photo.width * tiles.length;
  canvas.height = photo.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D context');
  context.fillStyle = paperInput.value;
  context.fillRect(0, 0, canvas.width, canvas.height);
  tiles.forEach((tile, index) => {
    context.drawImage(toCanvas(tile), index * photo.width, 0);
  });
  return canvas.toDataURL('image/png');
}

Object.assign(globalThis, { drawingSpike: { bench, sheet } });

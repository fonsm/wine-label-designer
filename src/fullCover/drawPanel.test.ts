import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../collar/defaults';
import { bottleShape } from '../templates/catalog';
import { fullCoverGeometry } from '../print/geometry';
import {
  canvasMeasurePanel,
  drawPanel,
  drawPanelPicture,
  panelFontSpecs,
  spineColor,
} from './drawPanel';
import { layoutPanel } from './panelLayout';
import { exampleWineInfo } from './testing/exampleWine';
import { parseWineInfo } from './wineInfo';

function exampleLayout() {
  const cover = fullCoverGeometry(
    { widthMm: 247, heightMm: 110, panelWidthMm: 127 },
    bottleShape('schlegel-750'),
  );
  const info = parseWineInfo(exampleWineInfo, 'de');
  if ('problem' in cover || 'problems' in info) throw new Error('the example must be valid');
  const result = layoutPanel(
    cover,
    info.wine,
    'de',
    (text, font) => text.length * font.sizeMm * 0.5,
  );
  if ('problem' in result) throw new Error(result.problem);
  return result.layout;
}

/** Records what is drawn (no canvas in unit tests). */
function recorder() {
  const rects: { color: string; box: number[] }[] = [];
  const texts: {
    text: string;
    x: number;
    y: number;
    font: string;
    color: string;
    scale: number;
  }[] = [];
  let at = { x: 0, y: 0, scale: 1 };
  const saved: (typeof at)[] = [];
  const context = {
    fillStyle: '',
    font: '',
    textAlign: '',
    textBaseline: '',
    save: () => void saved.push(at),
    restore: () => {
      at = saved.pop() ?? at;
    },
    translate: (x: number, y: number) => {
      at = { ...at, x: at.x + x * at.scale, y: at.y + y * at.scale };
    },
    scale: (by: number) => {
      at = { ...at, scale: at.scale * by };
    },
    rotate: () => undefined,
    beginPath: () => undefined,
    closePath: () => undefined,
    moveTo: () => undefined,
    arcTo: () => undefined,
    fill: () => undefined,
    measureText: (text: string) => ({ width: text.length }),
    fillRect(...box: number[]) {
      rects.push({ color: this.fillStyle, box });
    },
    fillText(text: string, x: number, y: number) {
      texts.push({
        text,
        x: at.x + x * at.scale,
        y: at.y + y * at.scale,
        font: this.font,
        color: this.fillStyle,
        scale: at.scale,
      });
    },
  };
  return { context: context as unknown as CanvasRenderingContext2D, rects, texts };
}

describe('drawing the fixed panel', () => {
  it('fills the panel with its colour, also the bleed on its three outer edges', () => {
    const { context, rects } = recorder();
    drawPanel(context, exampleLayout(), '#8b1c2c', { pxPerMm: 10, bleedMm: 3 });
    // Not to the right: there the design area begins.
    expect(rects[0]).toEqual({ color: '#8b1c2c', box: [-30, -30, 1300, 1160] });
  });

  it('fills a whole picture for the PDF, up to the last pixel, with the bleed included', () => {
    const { context, rects, texts } = recorder();
    const canvas = { width: 0, height: 0, getContext: () => context };
    const layout = exampleLayout();
    // 130 x 116 mm at 600 dpi, rounded up to whole pixels.
    drawPanelPicture(canvas as unknown as HTMLCanvasElement, layout, '#8b1c2c', {
      pixelWidth: 3071,
      pixelHeight: 2741,
      bleedMm: 3,
    });
    expect([canvas.width, canvas.height]).toEqual([3071, 2741]);
    expect(rects[0]).toEqual({ color: '#8b1c2c', box: [0, 0, 3071, 2741] });
    const pxPerMm = 3071 / 130;
    const volume = layout.texts.find((text) => text.text === '750 ml');
    expect(texts.find((text) => text.text === '750 ml')?.x).toBeCloseTo(
      ((volume?.x ?? 0) + 3) * pxPerMm,
      6,
    );
  });

  it('draws every text of the layout at its place and size', () => {
    const { context, texts } = recorder();
    const layout = exampleLayout();
    drawPanel(context, layout, '#8b1c2c', { pxPerMm: 10 });
    const volume = layout.texts.find((text) => text.text === '750 ml');
    const drawn = texts.find((text) => text.text === '750 ml');
    expect(drawn?.x).toBeCloseTo((volume?.x ?? 0) * 10, 6);
    expect(drawn?.y).toBeCloseTo((volume?.baseline ?? 0) * 10, 6);
    expect(drawn?.font).toContain('"Outfit"');
    expect(drawn?.font).toContain('800');
    // Spaced letters are drawn one by one: the texts together are complete.
    const all = texts
      .map((text) => text.text)
      .join('')
      .replace(/\s/g, '');
    for (const text of layout.texts) expect(all).toContain(text.text.replace(/\s/g, ''));
    expect(texts.at(-1)).toMatchObject({ text: 'RIESLING', color: spineColor('#8b1c2c') });
  });

  it('sets and measures the type at the same pixel size at every resolution', () => {
    // With an optical size (as Inter had until 2026-12-20), letters are narrower at larger pixel
    // sizes: set at the final size, the lines would not be as wide as measured.
    const layout = exampleLayout();
    const measuring = { font: '', measureText: () => ({ width: 1 }) };
    canvasMeasurePanel(measuring as unknown as CanvasRenderingContext2D)('750 ml', {
      family: 'Inter',
      weight: 400,
      sizeMm: 2.5,
    });
    const sizeOf = (font: string) => / ([\d.]+)px /.exec(font)?.[1];
    for (const pxPerMm of [4, 23.6]) {
      const { context, texts } = recorder();
      drawPanel(context, layout, '#8b1c2c', { pxPerMm });
      expect(new Set(texts.map(({ font }) => sizeOf(font)))).toEqual(
        new Set([sizeOf(measuring.font)]),
      );
      const volume = layout.texts.find((text) => text.text === '750 ml');
      const drawn = texts.find((text) => text.text === '750 ml');
      expect(Number(sizeOf(drawn?.font ?? '')) * (drawn?.scale ?? 0)).toBeCloseTo(
        (volume?.sizeMm ?? 0) * pxPerMm,
        6,
      );
    }
  });

  it('loads every font and weight the layout uses', () => {
    const specs = panelFontSpecs();
    const { texts, spine } = exampleLayout();
    for (const { family, weight } of [...texts, spine])
      expect(
        specs.some((spec) => spec.includes(`"${family}"`) && spec.includes(` ${String(weight)} `)),
      ).toBe(true);
  });
});

describe("the spine's colour", () => {
  it.each(['#8b1c2c', '#1f3a24', '#000000', '#ffffff', '#f2ede4', '#e0b000', '#808080', '#777777'])(
    'can be read on %s (at least 3:1)',
    (panel) => {
      expect(contrastRatio(spineColor(panel), panel)).toBeGreaterThanOrEqual(3);
    },
  );

  it('is readable on every shade of grey and on strong colours', () => {
    for (let level = 0; level <= 255; level += 5) {
      const hex = level.toString(16).padStart(2, '0');
      for (const panel of [`#${hex}${hex}${hex}`, `#${hex}00ff`, `#ff${hex}00`, `#00${hex}40`])
        expect(contrastRatio(spineColor(panel), panel), panel).toBeGreaterThanOrEqual(3);
    }
  });

  it("is a light tint on a dark panel and a dark one on a light panel, in the panel's hue", () => {
    const light = spineColor('#8b1c2c');
    expect(contrastRatio(light, '#000000')).toBeGreaterThan(contrastRatio('#8b1c2c', '#000000'));
    expect(light).not.toBe('#ffffff');
    // A clear pink on wine red, as in the mock-ups, not a greyish one.
    const [red = 0, green = 0] = [1, 3].map((from) => parseInt(light.slice(from, from + 2), 16));
    expect(red - green).toBeGreaterThan(50);
    expect(contrastRatio(spineColor('#f2ede4'), '#ffffff')).toBeGreaterThan(3);
  });
});

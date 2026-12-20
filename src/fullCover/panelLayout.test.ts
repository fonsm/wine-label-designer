import { describe, expect, it } from 'vitest';
import { bottleShape } from '../templates/catalog';
import { fullCoverGeometry, type FullCoverSize } from '../print/geometry';
import { layoutPanel, type MeasurePanelText, type PanelLayout } from './panelLayout';
import { exampleWineInfo } from './testing/exampleWine';
import { parseWineInfo } from './wineInfo';

/** Like a real font: a character is about half as wide as the type is high. */
const measure: MeasurePanelText = (text, font) => text.length * font.sizeMm * 0.5;
const PT = 25.4 / 72;

const SIZES = [
  ['bordeaux-750', { widthMm: 248, heightMm: 130, panelWidthMm: 128 }],
  ['schlegel-750', { widthMm: 247, heightMm: 110, panelWidthMm: 127 }],
  ['champagne-750', { widthMm: 288, heightMm: 100, panelWidthMm: 148 }],
] as const;

const cover = (id: string, size: FullCoverSize) => {
  const result = fullCoverGeometry(size, bottleShape(id));
  if ('problem' in result) throw new Error(result.problem);
  return result;
};
const schlegel = cover(...SIZES[1]);
const tryLayout = (change: Record<string, unknown> = {}, on = schlegel) => {
  const info = parseWineInfo({ ...exampleWineInfo, ...change }, 'de');
  if ('problems' in info) throw new Error(info.problems.join('; '));
  return layoutPanel(on, info.wine, 'de', measure);
};
const layout = (change: Record<string, unknown> = {}, on = schlegel): PanelLayout => {
  const result = tryLayout(change, on);
  if ('problem' in result) throw new Error(result.problem);
  return result.layout;
};
/** Everything printed in the box, top to bottom, as one text. */
const printed = ({ texts }: PanelLayout) =>
  [...texts]
    .sort((a, b) => a.baseline - b.baseline || a.x - b.x)
    .map((text) => text.text)
    .join(' ');
const find = ({ texts }: PanelLayout, part: string) => {
  const found = texts.find((text) => text.text.includes(part));
  if (!found) throw new Error(`"${part}" is not printed`);
  return found;
};

describe('the fixed panel (docs/specs/full-cover-label.md, "The panel\'s layout")', () => {
  it('prints every mandatory detail, with the fixed words in German', () => {
    const text = printed(layout());
    for (const part of [
      'WEINGUT MUSTER',
      'Riesling Kabinett 2025',
      'Qualitätswein · Mosel · geschützte Ursprungsbezeichnung',
      'Wein aus Deutschland',
      '12,5 % vol',
      '750 ml',
      'Enthält Sulfite',
      'Zutaten:',
      'Trauben,',
      'Nährwerte je 100 ml',
      '293 kJ / 70 kcal',
      'Eiweiß',
      '0,8 g',
      'Abgefüllt von:',
      'Deutschland',
    ])
      expect(text, part).toContain(part);
  });

  it.each(SIZES)('keeps everything inside the legal box on %s', (id, size) => {
    const on = cover(id, size);
    const { legalBox } = on;
    const result = layout({}, on);
    expect(result.box).toEqual(legalBox);
    const right = legalBox.x + legalBox.widthMm;
    const bottom = legalBox.y + legalBox.heightMm;
    for (const text of result.texts) {
      const spaced = text.text.length * text.letterSpacingEm * text.sizeMm;
      expect(text.x, text.text).toBeGreaterThanOrEqual(legalBox.x + 3.7 - 1e-9);
      expect(text.x + measure(text.text, text) + spaced, text.text).toBeLessThanOrEqual(
        right - 3.7 + 1e-9,
      );
      expect(text.baseline - text.sizeMm * 0.8, text.text).toBeGreaterThanOrEqual(legalBox.y + 2);
      expect(text.baseline, text.text).toBeLessThan(bottom - 3);
    }
  });

  it('prints nothing smaller than 6.75 pt', () => {
    const { texts, spine } = layout();
    for (const text of [...texts, spine])
      expect(text.sizeMm / PT, text.text).toBeGreaterThanOrEqual(6.75 - 1e-9);
  });

  it('prints alcohol and volume large and side by side: the same field of vision', () => {
    const result = layout();
    const [alcohol, volume] = [find(result, '% vol'), find(result, '750 ml')];
    expect(alcohol.baseline).toBe(volume.baseline);
    expect(alcohol.sizeMm / PT).toBeCloseTo(13.5, 9);
    expect(volume.sizeMm / PT).toBeCloseTo(13.5, 9);
    expect(find(result, 'Enthält').baseline).toBe(alcohol.baseline);
    expect(printed(layout({ alcohol: 12 }))).toContain('12 % vol');
  });

  it('puts long allergens below the alcohol instead of outside the box', () => {
    const allergens = 'Enthält Sulfite, Eiprotein, Lysozym aus Ei und Milcherzeugnisse';
    const result = layout({ allergens });
    expect(find(result, 'Enthält').baseline).toBeGreaterThan(find(result, '% vol').baseline);
    expect(printed(result)).toContain('Milcherzeugnisse');
  });

  it('prints the allergens in the ingredients in bold, and nothing else', () => {
    const { texts } = layout({
      ingredients:
        'Trauben, Säureregulator: Milchsäure, Konservierungsstoffe: Sulfite, Kaliummetabisulfit, Lysozym (aus Ei), Kasein (Milch), Eisen',
    });
    const top = find({ texts } as PanelLayout, 'Zutaten:').baseline;
    const column = texts.filter(
      (text) => text.x < schlegel.legalBox.x + 35 && text.baseline >= top && text.weight >= 700,
    );
    const bold = column.map((text) => text.text.trim()).join(' ');
    expect(bold.split(/\s+/)).toEqual([
      'Zutaten:',
      'Sulfite',
      'Kaliummetabisulfit',
      'Lysozym',
      'Ei',
      'Kasein',
      'Milch',
    ]);
  });

  it('lists the nutrition in the legal order, "davon" rows indented, values aligned right', () => {
    const result = layout();
    const names = ['Brennwert', 'Fett', 'davon', 'Kohlenhydrate', 'davon Zucker', 'Eiweiß', 'Salz'];
    const rows = names.map((name) => find(result, name));
    const heights = rows.map((row) => row.baseline);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    expect(rows[2]?.x).toBeGreaterThan(rows[1]?.x ?? Number.NaN);
    expect(rows[4]?.x).toBe(rows[2]?.x);
    const right = schlegel.legalBox.x + schlegel.legalBox.widthMm - 3.7;
    for (const value of ['293 kJ / 70 kcal', '2,6 g', '0,8 g']) {
      const text = find(result, value);
      expect(text.x + measure(text.text, text), value).toBeCloseTo(right, 9);
    }
  });

  it('leaves out what the product does not have', () => {
    const text = printed(layout({ producer: null, pdo_pgi: null }));
    expect(text).not.toContain('WEINGUT MUSTER');
    expect(text).toContain('Qualitätswein');
    expect(text).not.toContain('·');
    expect(text).not.toContain('null');
  });

  it('prints the sugar content and the minimum durability when they are set', () => {
    const text = printed(
      layout({ sugar_content: 'brut', minimum_durability: 'mindestens haltbar bis 12/2027' }),
    );
    expect(text).toContain('brut');
    expect(text).toContain('mindestens haltbar bis 12/2027');
  });

  it('keeps the bottler at the bottom of the box', () => {
    const { texts } = layout();
    const last = Math.max(...texts.map((text) => text.baseline));
    const bottom = schlegel.legalBox.y + schlegel.legalBox.heightMm;
    expect(bottom - last).toBeGreaterThan(3);
    expect(bottom - last).toBeLessThan(5);
    expect(find({ texts } as PanelLayout, 'Deutschland').text).toBeDefined();
  });

  it('refuses text that does not fit instead of shrinking it, and says so', () => {
    const tooLong = tryLayout({ ingredients: 'Trauben, Saccharose, '.repeat(60) });
    expect('problem' in tooLong && tooLong.problem).toMatch(/mm too high/);
    const tooWide = tryLayout({ bottler: 'Wein'.repeat(60) });
    expect('problem' in tooWide && tooWide.problem).toMatch(/WeinWein.* is too wide/);
  });

  describe('the spine', () => {
    it('is as large as fits 80 % of the height, at most 16.4 mm', () => {
      const short = layout({ spine_text: 'SEKT' }).spine;
      expect(short.sizeMm).toBe(16.4);
      const long = layout({ spine_text: 'SPÄTBURGUNDER ROSÉ' }).spine;
      expect(long.sizeMm).toBeLessThan(16.4);
      expect(measure(long.text, long)).toBeCloseTo(0.8 * 110, 9);
    });

    it('stands in the middle of its 20 mm strip, right of the legal box', () => {
      const { spine } = layout();
      expect(spine.centerX).toBe(127 - 11);
      expect(spine.centerY).toBe(55);
    });

    it('refuses a text so long that it could not be read', () => {
      const result = tryLayout({ spine_text: 'RIESLING '.repeat(20) });
      expect('problem' in result && result.problem).toContain('spine_text');
    });
  });
});

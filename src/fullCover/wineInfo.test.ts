import { describe, expect, it } from 'vitest';
import { NUTRIENTS, NUTRIENT_NAMES, parseWineInfo } from './wineInfo';
import { exampleWineInfo } from './testing/exampleWine';

const problems = (change: Record<string, unknown>): string[] => {
  const result = parseWineInfo({ ...exampleWineInfo, ...change }, 'de');
  return 'problems' in result ? result.problems : [];
};
const wine = (change: Record<string, unknown> = {}) => {
  const result = parseWineInfo({ ...exampleWineInfo, ...change }, 'de');
  if ('problems' in result) throw new Error(result.problems.join('; '));
  return result.wine;
};
const withoutRow = (name: string) =>
  exampleWineInfo.nutrition
    .split('\n')
    .filter((row) => !row.startsWith(`${name}:`))
    .join('\n');

describe("the wine's mandatory details (product metafields wine_info.*)", () => {
  it("reads the spec's example", () => {
    expect(wine()).toEqual({
      producer: 'Weingut Muster',
      wineName: 'Riesling Kabinett 2025',
      spineText: 'RIESLING',
      category: 'Qualitätswein',
      pdoPgi: 'Mosel · geschützte Ursprungsbezeichnung',
      origin: 'Wein aus Deutschland',
      alcohol: 12.5,
      volumeMl: 750,
      allergens: 'Enthält Sulfite',
      ingredients: 'Trauben, Saccharose, Konservierungsstoff: Sulfite',
      nutrition: {
        energy: '293 kJ / 70 kcal',
        fat: '0 g',
        saturatedFat: '0 g',
        carbohydrates: '2,6 g',
        sugars: '0,8 g',
        protein: '0 g',
        salt: '0 g',
      },
      bottler: 'Weingut Muster, Moselweinstraße 1, 54470 Bernkastel-Kues, Deutschland',
      sugarContent: null,
      minimumDurability: null,
    });
  });

  it('takes numbers also as text, as Shopify may write them', () => {
    expect(wine({ alcohol: '12.5', volume_ml: '750' })).toMatchObject({
      alcohol: 12.5,
      volumeMl: 750,
    });
    expect(wine({ alcohol: '12.0' }).alcohol).toBe(12);
    // De-alcoholised wine can have none at all: 0 is a value, not a missing one.
    expect(wine({ alcohol: 0 }).alcohol).toBe(0);
  });

  it.each([
    'wine_name',
    'spine_text',
    'category',
    'origin',
    'alcohol',
    'volume_ml',
    'allergens',
    'ingredients',
    'nutrition',
    'bottler',
  ])('refuses a product without %s, and names it', (key) => {
    for (const value of [undefined, null, '', ' \n ']) {
      expect(problems({ [key]: value })).toEqual([`wine_info.${key} is not set`]);
    }
  });

  it.each(['producer', 'pdo_pgi', 'sugar_content', 'minimum_durability'])(
    'does not need %s for this wine',
    (key) => {
      for (const value of [undefined, null, '']) expect(problems({ [key]: value })).toEqual([]);
    },
  );

  it('names every problem at once, so the shop owner can fix them in one go', () => {
    expect(problems({ origin: '', bottler: null, alcohol: 'abc' })).toEqual([
      'wine_info.origin is not set',
      'wine_info.alcohol "abc" is not a number from 0 to 25 with at most one decimal',
      'wine_info.bottler is not set',
    ]);
  });

  it('refuses an alcohol or a volume that cannot be right', () => {
    for (const alcohol of ['12,5 %', 125, -1, 12.55, true, 'Infinity', '0x0c'])
      expect(problems({ alcohol }), String(alcohol)).toHaveLength(1);
    for (const volume_ml of [0, -750, 750.5, '75 cl', [], '1e3'])
      expect(problems({ volume_ml }), String(volume_ml)).toHaveLength(1);
  });

  it('refuses a text field that holds something else', () => {
    expect(problems({ origin: { value: 'Deutschland' } })).toEqual(['wine_info.origin is no text']);
  });

  it('refuses data that is not an object', () => {
    for (const data of [null, undefined, 'text', 5, []]) {
      const result = parseWineInfo(data, 'de');
      expect('problems' in result, String(data)).toBe(true);
    }
  });

  it('needs the sugar content for sparkling wine', () => {
    for (const category of [
      'Schaumwein',
      'Qualitätsschaumwein',
      'Deutscher Sekt b.A.',
      'Crémant',
    ]) {
      expect(problems({ category }), category).toEqual([
        'wine_info.sugar_content is not set (needed for sparkling wine)',
      ]);
      expect(wine({ category, sugar_content: 'brut' }).sugarContent).toBe('brut');
    }
    // Champagne may name only its protected origin.
    expect(problems({ category: 'Wein', pdo_pgi: 'Champagne' })).toHaveLength(1);
  });

  it('needs the minimum durability for de-alcoholised wine', () => {
    for (const category of ['Entalkoholisierter Wein', 'Teilweise entalkoholisierter Wein']) {
      expect(problems({ category }), category).toEqual([
        'wine_info.minimum_durability is not set (needed for de-alcoholised wine)',
      ]);
      expect(
        wine({ category, minimum_durability: 'mindestens haltbar bis 12/2027' }).minimumDurability,
      ).toBe('mindestens haltbar bis 12/2027');
    }
  });
});

describe('the nutrition rows', () => {
  it('names all seven in the label language', () => {
    expect(NUTRIENTS.map((nutrient) => NUTRIENT_NAMES.de[nutrient])).toEqual([
      'Brennwert',
      'Fett',
      'davon gesättigte Fettsäuren',
      'Kohlenhydrate',
      'davon Zucker',
      'Eiweiß',
      'Salz',
    ]);
  });

  it('finds the rows in any order, with Windows line breaks, spare spaces and empty lines', () => {
    const rows = exampleWineInfo.nutrition.split('\n').reverse();
    const nutrition = `\r\n${rows.join(' \r\n\r\n').replace('davon Zucker:', '  DAVON  zucker :')}\r\n`;
    expect(wine({ nutrition }).nutrition).toEqual(wine().nutrition);
  });

  it('finds names typed with combined accents (as macOS may copy them)', () => {
    expect(wine({ nutrition: exampleWineInfo.nutrition.normalize('NFD') }).nutrition.fat).toBe(
      '0 g',
    );
  });

  it.each(Object.values(NUTRIENT_NAMES.de))('refuses a declaration without "%s"', (name) => {
    expect(problems({ nutrition: withoutRow(name) })).toEqual([
      `wine_info.nutrition has no row "${name}"`,
    ]);
  });

  it('refuses a row without a value, a row twice and a row it does not know', () => {
    const { nutrition } = exampleWineInfo;
    expect(problems({ nutrition: `${withoutRow('Salz')}\nSalz:` })).toEqual([
      'wine_info.nutrition: the row "Salz:" is not "Name: value"',
    ]);
    expect(problems({ nutrition: `${nutrition}\nSalz: 1 g` })).toEqual([
      'wine_info.nutrition has the row "Salz" twice',
    ]);
    // Nothing is left out silently.
    expect(problems({ nutrition: `${nutrition}\nBallaststoffe: 0 g` })).toEqual([
      'wine_info.nutrition has an unknown row "Ballaststoffe"',
    ]);
  });
});

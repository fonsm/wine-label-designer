// The wine's mandatory details for a full cover's fixed panel, from the product's metafields
// `wine_info.*` (docs/specs/full-cover-label.md, "Product metafields"). Everything is checked
// before a full cover is offered: it can never be ordered with a half-empty panel.

/** The panel's nutrition rows, in the order they are printed. */
export const NUTRIENTS = [
  'energy',
  'fat',
  'saturatedFat',
  'carbohydrates',
  'sugars',
  'protein',
  'salt',
] as const;
export type Nutrient = (typeof NUTRIENTS)[number];

/**
 * The rows' names in each label language: how `nutrition` names them and how they are printed.
 * Not UI texts: they follow the label's language, not the shopper's.
 */
export const NUTRIENT_NAMES = {
  de: {
    energy: 'Brennwert',
    fat: 'Fett',
    saturatedFat: 'davon gesättigte Fettsäuren',
    carbohydrates: 'Kohlenhydrate',
    sugars: 'davon Zucker',
    protein: 'Eiweiß',
    salt: 'Salz',
  },
} as const satisfies Record<string, Record<Nutrient, string>>;

/** The languages a label's fixed words can be printed in. */
export type LabelLanguage = keyof typeof NUTRIENT_NAMES;
export const DEFAULT_LABEL_LANGUAGE: LabelLanguage = 'de';

export function isLabelLanguage(language: string): language is LabelLanguage {
  return Object.hasOwn(NUTRIENT_NAMES, language);
}

export interface WineInfo {
  producer: string | null;
  wineName: string;
  spineText: string;
  category: string;
  pdoPgi: string | null;
  origin: string;
  /** Percent by volume. */
  alcohol: number;
  volumeMl: number;
  allergens: string;
  ingredients: string;
  /** The values as written, for example "2,6 g". */
  nutrition: Record<Nutrient, string>;
  bottler: string;
  sugarContent: string | null;
  minimumDurability: string | null;
}

/** Wine has at most about 22 % vol (fortified): more is a typing mistake, like 125 for 12.5. */
const MAX_ALCOHOL = 25;
const ALCOHOL = /^\d{1,2}(\.\d0*)?$/;
const VOLUME = /^[1-9]\d{0,5}$/;

/** Sparkling wine must state its sugar content. Champagne may name only its protected origin. */
const SPARKLING = /schaumwein|sekt|champagne|cr[ée]mant|\bcava\b/i;
/** De-alcoholised wine, also partly, must state its minimum durability. */
const DE_ALCOHOLISED = /entalkoholisiert/i;

const oneLine = (text: string) => text.normalize('NFC').replace(/\s+/g, ' ').trim();

/** The seven rows, "Name: value" each; what is wrong with them is added to problems. */
function readNutrition(
  text: string,
  language: LabelLanguage,
  problems: string[],
): Record<Nutrient, string> {
  const names = NUTRIENT_NAMES[language];
  const values: Partial<Record<Nutrient, string>> = {};
  const before = problems.length;
  for (const line of text.split(/\r\n|\r|\n/)) {
    const row = oneLine(line);
    if (row === '') continue;
    const colon = row.indexOf(':');
    const name = row.slice(0, Math.max(colon, 0)).trim();
    const value = row.slice(colon + 1).trim();
    if (name === '' || value === '') {
      problems.push(`wine_info.nutrition: the row "${row}" is not "Name: value"`);
      continue;
    }
    const nutrient = NUTRIENTS.find((each) => names[each].toLowerCase() === name.toLowerCase());
    if (!nutrient) problems.push(`wine_info.nutrition has an unknown row "${name}"`);
    else if (values[nutrient] !== undefined)
      problems.push(`wine_info.nutrition has the row "${names[nutrient]}" twice`);
    else values[nutrient] = value;
  }
  // A row that could not be read is named above already, not a second time as missing.
  if (problems.length === before) {
    for (const nutrient of NUTRIENTS) {
      if (values[nutrient] === undefined)
        problems.push(`wine_info.nutrition has no row "${names[nutrient]}"`);
    }
  }
  const value = (nutrient: Nutrient) => values[nutrient] ?? '';
  return {
    energy: value('energy'),
    fat: value('fat'),
    saturatedFat: value('saturatedFat'),
    carbohydrates: value('carbohydrates'),
    sugars: value('sugars'),
    protein: value('protein'),
    salt: value('salt'),
  };
}

/** The wine's details, or everything that is missing or wrong (for the console). Never throws. */
export function parseWineInfo(
  data: unknown,
  language: LabelLanguage,
): { wine: WineInfo } | { problems: string[] } {
  if (typeof data !== 'object' || data === null || Array.isArray(data))
    return { problems: ["the product's wine_info metafields are missing"] };
  const fields = data as Record<string, unknown>;
  const problems: string[] = [];

  /** A field's text as typed, or '' when it is not set. */
  const raw = (key: string): string => {
    const value = fields[key];
    if (value === undefined || value === null) return '';
    if (typeof value === 'string') return value;
    problems.push(`wine_info.${key} is no text`);
    return '';
  };
  const optional = (key: string): string | null => oneLine(raw(key)) || null;
  const requiredRaw = (key: string): string => {
    const before = problems.length;
    const text = raw(key);
    if (text.trim() === '' && problems.length === before)
      problems.push(`wine_info.${key} is not set`);
    return text;
  };
  const required = (key: string) => oneLine(requiredRaw(key));
  const number = (key: string, valid: (text: string) => boolean, expected: string): number => {
    const value = fields[key];
    const text = typeof value === 'number' || typeof value === 'string' ? String(value).trim() : '';
    if (value === undefined || value === null || (typeof value === 'string' && text === ''))
      problems.push(`wine_info.${key} is not set`);
    else if (!valid(text)) problems.push(`wine_info.${key} "${text}" is not ${expected}`);
    return Number(text);
  };

  const nutrition = () => {
    const text = requiredRaw('nutrition');
    // Not set at all: one problem, not seven.
    return readNutrition(text, language, text.trim() === '' ? [] : problems);
  };

  const wine: WineInfo = {
    producer: optional('producer'),
    wineName: required('wine_name'),
    spineText: required('spine_text'),
    category: required('category'),
    pdoPgi: optional('pdo_pgi'),
    origin: required('origin'),
    alcohol: number(
      'alcohol',
      (text) => ALCOHOL.test(text) && Number(text) <= MAX_ALCOHOL,
      `a number from 0 to ${String(MAX_ALCOHOL)} with at most one decimal`,
    ),
    volumeMl: number('volume_ml', (text) => VOLUME.test(text), 'a whole number of millilitres'),
    allergens: required('allergens'),
    ingredients: required('ingredients'),
    nutrition: nutrition(),
    bottler: required('bottler'),
    sugarContent: optional('sugar_content'),
    minimumDurability: optional('minimum_durability'),
  };

  if (wine.sugarContent === null && SPARKLING.test(`${wine.category} ${wine.pdoPgi ?? ''}`))
    problems.push('wine_info.sugar_content is not set (needed for sparkling wine)');
  if (wine.minimumDurability === null && DE_ALCOHOLISED.test(wine.category))
    problems.push('wine_info.minimum_durability is not set (needed for de-alcoholised wine)');
  return problems.length > 0 ? { problems } : { wine };
}

// The words and number formats the app adds to a full cover's fixed panel, per label language.
// Printed on the label, not part of the UI: they follow the label's language, not the shopper's.
import type { LabelLanguage } from './wineInfo';

interface LabelWords {
  ingredients: string;
  nutrition: string;
  bottledBy: string;
  alcohol: (percent: number) => string;
  /**
   * Words in the ingredients that name an allergen found in wine (sulphites, egg, milk): printed
   * in bold. Whole words, so "Milchsäure" (lactic acid, no milk) is not one.
   */
  allergen: RegExp;
}

export const LABEL_WORDS: Record<LabelLanguage, LabelWords> = {
  de: {
    ingredients: 'Zutaten:',
    nutrition: 'Nährwerte je 100 ml',
    bottledBy: 'Abgefüllt von:',
    alcohol: (percent) => `${String(percent).replace('.', ',')} % vol`,
    allergen:
      /^(\p{L}*sulfite?n?|schwefeldioxid|ei|eier|ei(klar|weiß|protein|produkt|erzeugnis)\p{L}*|milch|milch(eiweiß|protein|produkt|erzeugnis)\p{L}*|[kc]asein\p{L}*|\p{L}*albumin|lysozym)$/iu,
  },
};

// What the block on the product page needs before anything is clicked: the language and the
// label variant. Kept small (no design format, no validation library): the product page loads it
// at once, the designer's own settings follow with the designer (designerConfig in config.ts).
import { detectLanguage, type Language } from '../i18n/core';

/** What the shop page writes for the app (data-* attributes and JSON scripts). */
export interface EmbedInput {
  /** data-language: the shop's language, for example "de" or "de-DE". */
  language: string | undefined;
  /** data-bottle: the id of one of the designer's built-in bottles. */
  bottleId: string | undefined;
  /** data-glass-color, data-capsule-color: the bottle's colours (#rrggbb), or none (built-in). */
  glassColor: string | undefined;
  capsuleColor: string | undefined;
  /** data-collar: "true" when the Bottle entry offers a collar label (a yes/no field). */
  collar: string | undefined;
  /** data-collar-height: the collar's height in mm from the Bottle entry, or none (built-in). */
  collarHeight: string | undefined;
  /** data-label-width, data-label-height: the bottle's label size in mm (the Bottle entry). */
  labelWidth: string | undefined;
  labelHeight: string | undefined;
  /**
   * data-full-cover-width, data-full-cover-height, data-full-cover-panel-width: the whole
   * full-cover label and its fixed panel in mm (the Bottle entry), or none (no full cover).
   */
  fullCoverWidth?: string | undefined;
  fullCoverHeight?: string | undefined;
  fullCoverPanelWidth?: string | undefined;
  /** The JSON script with the product's wine_info metafields (an object by key), or none. */
  wineInfoJson?: string | null | undefined;
  /** data-label-language: the language of the full cover's fixed words, or none (German). */
  labelLanguage?: string | undefined;
  /** The text of the JSON script with the bottle's label templates (a list), or null. */
  templatesJson: string | null;
  /** The text of the JSON script with the product's options and variants, or null. */
  productJson: string | null;
  /** The text of the JSON script with the shop's own graphics (a list), or none. */
  graphicsJson?: string | null;
  /**
   * The JSON script with the photo styles' files in the shop's Files (runtime, udnie, sketch, ink),
   * written only when the shop offers photo styles; none: no styles.
   */
  styleFilesJson?: string | null;
  /** The bottle's collar templates (the Bottle entry's collar_templates), a JSON list. */
  collarTemplatesJson?: string | null | undefined;
  /**
   * The signed-in buyer's own designs (designId, order, url), a JSON list, or none (signed
   * out): for "Use this design" (linkedDesign.ts).
   */
  myDesignsJson?: string | null;
  /** data-label-option: the product option for the label, for example "Label". */
  labelOption: string | undefined;
  /** data-label-value: its value for a personalised label, for example "Personalised label". */
  labelValue: string | undefined;
  /** data-original-value: its value without one, for example "Original label". */
  originalValue: string | undefined;
  /**
   * data-full-cover-value: its value for a full-cover label, for example "Full cover label", or
   * none: the product has no full cover (docs/specs/full-cover-label.md).
   */
  fullCoverValue?: string | undefined;
  /** The bottle's full-cover templates (the Bottle entry's full_cover_templates), a JSON list. */
  fullCoverTemplatesJson?: string | null | undefined;
}

/** A variant of the product, with its option values in the order of the product's options. */
export interface ProductVariant {
  id: string;
  options: string[];
}

/**
 * The personalised label is a variant of the product with a higher price (decided by the
 * project owner, 2026-11-29): the product option `optionIndex` has a value for it and one for
 * the original label.
 */
export interface LabelOrderConfig {
  optionIndex: number;
  personalisedValue: string;
  originalValue: string;
  /** The value for a full-cover label, if the product has one (a third value of the option). */
  fullCoverValue?: string;
  variants: ProductVariant[];
}

export interface BlockConfig {
  language: Language;
  /** The label variant, or null: then the app offers no personalised label. */
  labelOrder: LabelOrderConfig | null;
  /** Problems with the shop's data, for the console. */
  warnings: string[];
}

const VARIANT_ID = /^\d{1,20}$/;
/** Shopify allows at most 3 options and 2048 variants per product. */
const MAX_OPTIONS = 3;
const MAX_VARIANTS = 2048;

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

/** The product's options and variants, or what is wrong with them. */
function readProduct(
  data: unknown,
): { options: string[]; variants: ProductVariant[] } | { problem: string } {
  if (typeof data !== 'object' || data === null) return { problem: 'not an object' };
  const { options, variants } = data as { options?: unknown; variants?: unknown };
  if (!isStringList(options) || options.length < 1 || options.length > MAX_OPTIONS) {
    return { problem: `options: 1 to ${String(MAX_OPTIONS)} names expected` };
  }
  if (!Array.isArray(variants) || variants.length < 1 || variants.length > MAX_VARIANTS) {
    return { problem: `variants: 1 to ${String(MAX_VARIANTS)} expected` };
  }
  const read: ProductVariant[] = [];
  for (const [index, variant] of variants.entries()) {
    const { id, options: values } = (variant ?? {}) as { id?: unknown; options?: unknown };
    const validId =
      (typeof id === 'number' && Number.isInteger(id) && id > 0) ||
      (typeof id === 'string' && VARIANT_ID.test(id));
    if (!validId || !isStringList(values)) {
      return { problem: `variants.${String(index)}: an id and a list of option values expected` };
    }
    read.push({ id: String(id), options: values });
  }
  return { options, variants: read };
}

function parseLabelOrder(input: EmbedInput, warnings: string[]): LabelOrderConfig | null {
  const { productJson, labelOption, labelValue, originalValue } = input;
  const given = [productJson, labelOption, labelValue, originalValue];
  if (given.every((value) => value === undefined || value === null)) return null;
  const fail = (problem: string) => {
    warnings.push(`No personalised label: ${problem}.`);
    return null;
  };
  let data: unknown;
  try {
    data = JSON.parse(productJson ?? '');
  } catch {
    return fail("the product's data is missing or not valid JSON");
  }
  const product = readProduct(data);
  if ('problem' in product) return fail(`the product's data is wrong (${product.problem})`);
  if (!labelOption || !labelValue || !originalValue || labelValue === originalValue) {
    return fail('the label option or its values are missing in the block settings');
  }
  const optionIndex = product.options.indexOf(labelOption);
  if (optionIndex < 0) return fail(`the product has no option "${labelOption}"`);
  for (const value of [labelValue, originalValue]) {
    if (!product.variants.some((variant) => variant.options[optionIndex] === value)) {
      return fail(`no variant has the option value "${value}"`);
    }
  }
  const order: LabelOrderConfig = {
    optionIndex,
    personalisedValue: labelValue,
    originalValue,
    variants: product.variants,
  };
  const fullCoverValue = input.fullCoverValue?.trim() ?? '';
  if (fullCoverValue === '') return order;
  const ownValue =
    fullCoverValue !== labelValue &&
    fullCoverValue !== originalValue &&
    product.variants.some((variant) => variant.options[optionIndex] === fullCoverValue);
  if (!ownValue) {
    warnings.push(
      `No full-cover label: the value "${fullCoverValue}" is not a value of its own of the option "${labelOption}".`,
    );
    return order;
  }
  return { ...order, fullCoverValue };
}

/** Reads what the block needs. Never throws. */
export function parseBlockConfig(input: EmbedInput, preferred: readonly string[]): BlockConfig {
  const warnings: string[] = [];
  const language = detectLanguage(input.language ? [input.language, ...preferred] : preferred);
  const labelOrder = parseLabelOrder(input, warnings);
  return { language, labelOrder, warnings };
}

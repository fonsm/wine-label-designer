// The product's variants with and without a personalised label (see LabelOrderConfig): the
// original label, the personalised label and, if the product has one, the full cover.
import type { LabelOrderConfig } from './blockConfig';

export type LabelChoice = 'personalised' | 'fullCover' | 'original';

const valueOf = (config: LabelOrderConfig, choice: LabelChoice): string | undefined =>
  choice === 'personalised'
    ? config.personalisedValue
    : choice === 'fullCover'
      ? config.fullCoverValue
      : config.originalValue;

/** The label value as one of the app's choices, or null (not one of them). */
export function choiceOfValue(config: LabelOrderConfig, value: string): LabelChoice | null {
  if (value === config.personalisedValue) return 'personalised';
  if (config.fullCoverValue !== undefined && value === config.fullCoverValue) return 'fullCover';
  if (value === config.originalValue) return 'original';
  return null;
}

/** Which label the variant has, or null if it is not one of this product's. */
export function choiceOf(config: LabelOrderConfig, variantId: string): LabelChoice | null {
  const variant = config.variants.find((entry) => entry.id === variantId);
  const value = variant?.options[config.optionIndex];
  return value === undefined ? null : choiceOfValue(config, value);
}

/** Whether the variant is one with a label of the shopper's own: personalised or full cover. */
export function isPersonalised(config: LabelOrderConfig, variantId: string): boolean {
  const choice = choiceOf(config, variantId);
  return choice === 'personalised' || choice === 'fullCover';
}

/**
 * The variant with the same other options as `variantId` and the chosen label, or null if the
 * product has none (or `variantId` is not one of its variants).
 */
export function variantWithLabel(
  config: LabelOrderConfig,
  variantId: string,
  choice: LabelChoice,
): string | null {
  const current = config.variants.find((entry) => entry.id === variantId);
  const wanted = valueOf(config, choice);
  if (!current || wanted === undefined) return null;
  const match = config.variants.find((entry) =>
    entry.options.every((value, index) =>
      index === config.optionIndex ? value === wanted : value === current.options[index],
    ),
  );
  return match?.id ?? null;
}

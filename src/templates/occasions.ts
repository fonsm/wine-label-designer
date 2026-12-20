// The occasions a label template can be for: the categories in the shop popup's step 1 and in the
// admin page's gallery (docs/specs/templates-and-graphics.md, "Occasions"). Without the library's
// templates themselves (library.ts), so the shop's designer stays small.
import occasions from './data/library/occasions.json';

export type Occasion = keyof typeof occasions;

/** The library's template ids of each occasion, in the order they are shown; "more" last. */
export const OCCASIONS: Readonly<Record<Occasion, readonly string[]>> = occasions;

const NAMES = Object.keys(OCCASIONS) as Occasion[];

/** A library template's occasion; "more" for one without. */
export function occasionOf(id: string): Occasion {
  return NAMES.find((name) => OCCASIONS[name].includes(id)) ?? 'more';
}

export const isOccasion = (value: unknown): value is Occasion =>
  typeof value === 'string' && Object.hasOwn(OCCASIONS, value);

/**
 * The occasion of a shop's template: the shop owner's choice (the Label template's field
 * `occasion`), or else that of the library template it was made from (its design's templateId).
 */
export const templateOccasion = (chosen: unknown, templateId: string): Occasion =>
  isOccasion(chosen) ? chosen : occasionOf(templateId);

/** The occasions to choose from among these templates; none if there is only one. */
export function occasionsIn(templates: readonly { occasion?: Occasion }[]): Occasion[] {
  const present = NAMES.filter((name) => templates.some((template) => template.occasion === name));
  return present.length > 1 ? present : [];
}

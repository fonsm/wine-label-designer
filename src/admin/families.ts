// The cards of the admin's "Templates" tab (docs/specs/admin.md, "One gallery"): one card per
// template with all its label sizes, from the shop's Label templates and the app's library, and
// what each card can do on a bottle. Pure functions.
//
// The shop stores no link between the sizes of a template, so they are found by what they are: a
// library template by its content or (edited) by its name, the shop's own by their name.
import { parseDesignJson } from '../model/serialize';
import type { Design } from '../model/schema';
import type { LabelSize } from '../print/geometry';
import { OCCASIONS, occasionOf, templateOccasion, type Occasion } from '../templates/occasions';
import type { AdminBottle, AdminTemplate } from './api';
import { labelSizeOf, libraryNames, libraryTemplates } from './library';
import { adminMessages } from './messages';
import { sameLabelSize } from './templateIdeas';

export interface TemplateVersion {
  /** Null for a broken template, like the design. */
  size: LabelSize | null;
  design: Design | null;
  /** The shop's entry, or null while the template is only in the library. */
  shop: AdminTemplate | null;
}

export interface TemplateFamily {
  key: string;
  name: string;
  /** As buyers find it in step 1 (templateOccasion). */
  occasion: Occasion;
  /** The shop owner's own choice (the field `occasion`), or null: then it is the library's. */
  chosenOccasion: Occasion | null;
  /** The highest label first. */
  versions: TemplateVersion[];
}

const normalName = (name: string) => name.trim().toLowerCase();
/** The names new templates get: many share them, so they say nothing. */
const DEFAULT_NAMES = new Set(
  Object.values(adminMessages).map((texts) => normalName(texts.defaultName)),
);

/** A label's content with its size, whatever bottle it was saved for (as `sameLabel`). */
const contentOf = ({ labelSize, elements, assets }: Design) =>
  JSON.stringify([labelSize.widthMm, labelSize.heightMm, elements, assets]);

/** Every template as a card; `nameOf`: a library template's name in the page's language. */
export function templateFamilies(
  shopTemplates: readonly AdminTemplate[],
  nameOf: (libraryId: string) => string,
): TemplateFamily[] {
  const library = libraryTemplates();
  const byContent = new Map(library.map((each) => [contentOf(each.design), each.id]));
  const byName = new Map(
    library.flatMap((each) =>
      libraryNames(each.id).map((name) => [normalName(name), each.id] as const),
    ),
  );
  const families = new Map<string, TemplateFamily>();

  for (const shop of shopTemplates) {
    const loaded = parseDesignJson(JSON.stringify(shop.design));
    const design = loaded.ok ? loaded.design : null;
    const size = design?.labelSize ?? null;
    const own = `id:${shop.id}`;
    let key = own;
    let libraryId = design ? byContent.get(contentOf(design)) : undefined;
    if (design && size && libraryId === undefined) {
      const named = byName.get(normalName(shop.name));
      // Another label that only has the same name must not hide the library's one of its size.
      const hides = library.some(
        (each) =>
          each.id === named &&
          each.id !== design.templateId &&
          sameLabelSize(each.design.labelSize, size),
      );
      if (named !== undefined && !hides) libraryId = named;
      else if (named === undefined && !DEFAULT_NAMES.has(normalName(shop.name)))
        key = `name:${normalName(shop.name)}`;
    }
    if (libraryId !== undefined) key = `library:${libraryId}`;
    const sizeTaken = families
      .get(key)
      ?.versions.some((version) => size && sameLabelSize(size, version.size));
    if (sizeTaken) key = own;

    const family = families.get(key) ?? {
      key,
      name: shop.name,
      occasion: templateOccasion(shop.occasion, design?.templateId ?? ''),
      chosenOccasion: null,
      versions: [],
    };
    family.versions.push({ size, design, shop });
    if (family.chosenOccasion === null && shop.occasion) {
      family.chosenOccasion = shop.occasion;
      family.occasion = shop.occasion;
    }
    families.set(key, family);
  }

  for (const { id, design } of library) {
    const key = `library:${id}`;
    const family = families.get(key) ?? {
      key,
      name: nameOf(id),
      occasion: occasionOf(id),
      chosenOccasion: null,
      versions: [],
    };
    if (!family.versions.some((version) => sameLabelSize(design.labelSize, version.size)))
      family.versions.push({ size: design.labelSize, design, shop: null });
    families.set(key, family);
  }

  for (const family of families.values())
    family.versions.sort((a, b) => (b.size?.heightMm ?? 0) - (a.size?.heightMm ?? 0));
  // The shop's own first, then the library by occasion, in its order.
  const order = [...Object.values(OCCASIONS).flat(), ...library.map((each) => each.id)];
  const place = (family: TemplateFamily) => order.indexOf(family.key.replace(/^library:/, ''));
  return [...families.values()].sort((a, b) => place(a) - place(b));
}

export type BottleState =
  /** On the bottle; `ids`: the shop's entries that are. */
  | { kind: 'offered'; ids: string[] }
  /** A version of exactly its label size is there: one click offers it. */
  | { kind: 'ready'; version: TemplateVersion }
  /** The same label width: the app lays it out again for this height. */
  | { kind: 'recreate'; from: TemplateVersion & { design: Design } }
  /** Another label width: the shop owner lays it out in the designer. */
  | { kind: 'adjust'; from: TemplateVersion & { design: Design } }
  | { kind: 'broken' };

const hasDesign = (version: TemplateVersion): version is TemplateVersion & { design: Design } =>
  version.design !== null;

/** What this template is, or can be, on a bottle. */
export function bottleState(family: TemplateFamily, bottle: AdminBottle): BottleState {
  const ids = family.versions.flatMap(({ shop }) =>
    shop && bottle.templateIds.includes(shop.id) ? [shop.id] : [],
  );
  if (ids.length > 0) return { kind: 'offered', ids };
  const size = labelSizeOf(bottle);
  const ready = family.versions.find((version) => sameLabelSize(size, version.size));
  if (ready) return { kind: 'ready', version: ready };
  const drawn = family.versions.filter(hasDesign);
  const sameWidth = drawn.filter((version) => version.design.labelSize.widthMm === size.widthMm);
  // The versions are sorted, the highest first: the last one above this height is the nearest.
  const from =
    sameWidth.filter((version) => version.design.labelSize.heightMm > size.heightMm).at(-1) ??
    sameWidth[0];
  if (from) return { kind: 'recreate', from };
  return drawn[0] ? { kind: 'adjust', from: drawn[0] } : { kind: 'broken' };
}

export const familyOn = (family: TemplateFamily, bottle: AdminBottle): boolean =>
  bottleState(family, bottle).kind === 'offered';

/** The version a card shows: the chosen bottle's own, or the highest. */
export function previewVersion(
  family: TemplateFamily,
  bottle: AdminBottle | null,
): TemplateVersion | undefined {
  if (!bottle) return family.versions[0];
  const state = bottleState(family, bottle);
  if (state.kind === 'offered')
    return family.versions.find((version) => version.shop && state.ids.includes(version.shop.id));
  return state.kind === 'ready' ? state.version : family.versions[0];
}

// The template library (docs/specs/admin.md, "One gallery"): the app's own label templates as templates of the
// shop. One entry serves every bottle that offers the same label, so its sales are counted together.
import { DEFAULT_TEMPLATE_ID, type Design } from '../model/schema';
import { parseDesignJson } from '../model/serialize';
import { LABEL_HEIGHT_MM, LABEL_WIDTH_MM, type LabelSize } from '../print/geometry';
import { TEMPLATES, type Template } from '../templates/catalog';
import { LIBRARY, OCCASIONS, occasionOf, type Occasion } from '../templates/library';
import { libraryMessages } from '../templates/libraryMessages';
import { templateMessages } from '../templates/messages';
import {
  TemplateNotLinkedError,
  createEntry,
  listAllTemplates,
  setBottleTemplates,
  type AdminBottle,
  type AdminTemplate,
  type Fetch,
} from './api';
import { sameLabelSize } from './templateIdeas';

/**
 * The app's own templates: the occasion library (once per label size) and the built-in ones,
 * without the empty label (the shop always offers that one).
 */
export const libraryTemplates = (): readonly Template[] => [
  ...LIBRARY,
  ...TEMPLATES.filter((template) => template.id !== DEFAULT_TEMPLATE_ID),
];

/** The key of a library template's name. */
export const libraryNameKey = (id: string) =>
  id in libraryMessages.en.names ? `library:names.${id}` : `templates:templateNames.${id}`;

/** A library template's name in every language: what the shop may call it. */
export const libraryNames = (id: string): string[] => [
  ...Object.values(libraryMessages).map((texts) => texts.names[id] ?? id),
  ...Object.values(templateMessages).map((texts) => texts.templateNames[id] ?? id),
];

/** The templates by occasion, in the library's order; occasions without any are left out. */
export function byOccasion<T extends { id: string }>(
  templates: readonly T[],
): { occasion: Occasion; templates: T[] }[] {
  return (Object.keys(OCCASIONS) as Occasion[])
    .map((occasion) => ({
      occasion,
      templates: templates.filter((template) => occasionOf(template.id) === occasion),
    }))
    .filter((group) => group.templates.length > 0);
}

/** The label size of a bottle: the standard one if the shop has not set it, as in the editor. */
export const labelSizeOf = (bottle: AdminBottle): LabelSize =>
  bottle.labelSize ?? { widthMm: LABEL_WIDTH_MM, heightMm: LABEL_HEIGHT_MM };

/** The library templates made for exactly this bottle's label size. */
export const libraryTemplatesFor = (bottle: AdminBottle): readonly Template[] =>
  libraryTemplates().filter((template) =>
    sameLabelSize(template.design.labelSize, labelSizeOf(bottle)),
  );

/** A library template for this bottle: unchanged, with the bottle's shape. */
export const libraryDesign = (template: Template, bottle: AdminBottle): Design => ({
  ...template.design,
  bottleId: bottle.shape,
});

/** Whether two designs are the same label, whatever bottle they were saved for. */
export function sameLabel(a: Design, b: Design): boolean {
  const content = ({ labelSize, elements, assets }: Design) =>
    JSON.stringify([labelSize.widthMm, labelSize.heightMm, elements, assets]);
  return content(a) === content(b);
}

/** A shop's template that is this label, or undefined. */
export function findLabel(
  templates: readonly AdminTemplate[],
  design: Design,
): AdminTemplate | undefined {
  return templates.find((template) => {
    const stored = parseDesignJson(JSON.stringify(template.design));
    return stored.ok && sameLabel(stored.design, design);
  });
}

/**
 * Whether the bottle has this library template already: the same label, or the template edited
 * since it was added (made from it, and still under its own name; `names`: in every language).
 */
export function onBottle(
  templates: readonly AdminTemplate[],
  design: Design,
  names: readonly string[],
): boolean {
  if (findLabel(templates, design)) return true;
  return templates.some((template) => {
    if (!names.includes(template.name)) return false;
    const stored = parseDesignJson(JSON.stringify(template.design));
    return stored.ok && stored.design.templateId === design.templateId;
  });
}

export interface LibraryItem {
  name: string;
  design: Design;
  /** The shop's entry to link, if it is known; otherwise one with the same label is looked for. */
  template?: AdminTemplate | null;
  /** The shop owner's choice for the template's other sizes: a new entry gets it too. */
  occasion?: Occasion | null;
}

export interface LibraryResult {
  /** The bottle's new list. */
  ids: string[];
  /** The templates added to it, in order. */
  added: AdminTemplate[];
  /** Why it stopped before the last one, or null if all were added. */
  failed: unknown;
}

/**
 * Adds library templates to the bottle, after its others, with one change of its list. A label
 * the shop already has is linked, not copied; so trying again after a failure makes no second
 * entries. If the shop refuses one, the ones before it are still added (`failed` says why).
 * Throws TemplateNotLinkedError when the bottle refuses the list.
 */
export async function addFromLibrary(
  bottle: AdminBottle,
  items: readonly LibraryItem[],
  fetchFn?: Fetch,
): Promise<LibraryResult> {
  const existing = await listAllTemplates(fetchFn);
  const ids = [...bottle.templateIds];
  const added: AdminTemplate[] = [];
  let failed: unknown = null;
  for (const { name, design, template: known, occasion } of items) {
    let template = known ?? findLabel(existing, design);
    if (!template) {
      try {
        const id = await createEntry(name, design, fetchFn, 'label', occasion);
        template = { id, handle: '', name, design, ...(occasion && { occasion }) };
      } catch (error) {
        failed = error;
        break;
      }
    }
    if (ids.includes(template.id)) continue;
    ids.push(template.id);
    added.push(template);
  }
  if (added.length > 0) {
    try {
      await setBottleTemplates(bottle.id, ids, fetchFn);
    } catch (error) {
      throw new TemplateNotLinkedError(added[0]?.id ?? '', error);
    }
  }
  return { ids, added, failed };
}

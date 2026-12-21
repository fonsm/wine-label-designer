// The built-in templates (and, from ./bottleCatalog, the bottles): data files in ./data, bundled
// by Vite and checked with Zod when this module loads. A broken file stops the app and the tests
// with its file name.
import { upgradeDesign } from '../model/migrate';
import { DEFAULT_TEMPLATE_ID, designSchema, type Design } from '../model/schema';
import { describeIssues, fileId, type DataFiles } from './bottleCatalog';

import type { Occasion } from './occasions';

// The bottles live in ./bottleCatalog (also loaded outside Vite); offered here as before.
export {
  BOTTLES,
  activeBottles,
  bottleShape,
  defaultBottleId,
  loadBottles,
  setBottleCatalog,
} from './bottleCatalog';

export interface Template {
  id: string;
  design: Design;
  /** A shop's own template carries its name; built-in ones are named in templates/messages. */
  name?: string;
  /** A shop's own template has its occasion, for the choice in step 1; the built-in ones none. */
  occasion?: Occasion;
}

/** Validates template files (full designs) and sorts them, the empty label first. */
export function loadTemplates(files: DataFiles): Template[] {
  return Object.entries(files)
    .map(([path, data]) => {
      const result = designSchema.safeParse(upgradeDesign(data));
      if (!result.success) {
        throw new Error(`Invalid template file ${path}: ${describeIssues(result.error.issues)}`);
      }
      if (result.data.templateId !== fileId(path)) {
        throw new Error(
          `Template file ${path} has templateId "${result.data.templateId}"; it must match the file name`,
        );
      }
      return { id: result.data.templateId, design: result.data };
    })
    .sort((a, b) =>
      a.id === DEFAULT_TEMPLATE_ID
        ? -1
        : b.id === DEFAULT_TEMPLATE_ID
          ? 1
          : a.id.localeCompare(b.id),
    );
}

export const TEMPLATES: readonly Template[] = loadTemplates(
  import.meta.glob('./data/templates/*.json', { eager: true, import: 'default' }),
);

/** The templates the app offers: the built-in ones, or the shop's when embedded (see src/embed). */
let activeTemplateList: readonly Template[] = TEMPLATES;

/**
 * Offers the empty label and these templates (the shop's, for the product's bottle) instead of
 * the built-in ones; the empty label gets the shop's label size. Null restores the built-in ones.
 */
export function setTemplateCatalog(
  templates: readonly Template[] | null,
  labelSize: Design['labelSize'] | null = null,
): void {
  if (templates === null) {
    activeTemplateList = TEMPLATES;
    return;
  }
  const blank = TEMPLATES.find((template) => template.id === DEFAULT_TEMPLATE_ID);
  if (!blank) throw new Error('empty label template missing');
  const empty = labelSize ? { ...blank, design: { ...blank.design, labelSize } } : blank;
  activeTemplateList = [empty, ...templates];
}

export function activeTemplates(): readonly Template[] {
  return activeTemplateList;
}

/** A fresh copy of a template's design (changing it never changes the template). */
export function templateDesign(id: string): Design {
  const template = activeTemplateList.find((candidate) => candidate.id === id);
  if (!template) throw new Error(`Unknown template ${id}`);
  return structuredClone(template.design);
}

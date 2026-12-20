// The occasion library: label templates for weddings, Easter, Christmas and more, made in the
// label studio and approved by the project owner, each in every label size the shop's bottles have
// (data/library/<width>x<height>/<id>.json). Only the admin page offers them (its "Templates" tab);
// they are not in the workshop's gallery, so the app's first load stays small (assumption,
// docs/specs/templates-and-graphics.md, "The occasion library").
import { designSchema } from '../model/schema';
import { describeIssues, type DataFiles } from './bottleCatalog';
import type { Template } from './catalog';
import occasions from './data/library/occasions.json';

function loadLibrary(files: DataFiles): Template[] {
  return Object.entries(files).map(([path, data]) => {
    const result = designSchema.safeParse(data);
    if (!result.success) {
      throw new Error(`Invalid library file ${path}: ${describeIssues(result.error.issues)}`);
    }
    return { id: result.data.templateId, design: result.data };
  });
}

/** Every library template, once per label size. */
export const LIBRARY: readonly Template[] = loadLibrary(
  import.meta.glob('./data/library/*/*.json', { eager: true, import: 'default' }),
);

export type Occasion = keyof typeof occasions;

/** The template ids of each occasion, in the order the admin page shows them. */
export const OCCASIONS: Readonly<Record<Occasion, readonly string[]>> = occasions;

/** A template's occasion; "more" for one without. */
export function occasionOf(id: string): Occasion {
  const names = Object.keys(OCCASIONS) as Occasion[];
  return names.find((name) => OCCASIONS[name].includes(id)) ?? 'more';
}

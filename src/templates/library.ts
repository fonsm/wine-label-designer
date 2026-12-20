// The occasion library: label templates for weddings, Easter, Christmas and more, made in the
// label studio and approved by the project owner, each in every label size the shop's bottles have
// (data/library/<width>x<height>/<id>.json). Only the admin page offers them (its "Templates" tab);
// they are not in the workshop's gallery, so the app's first load stays small (assumption,
// docs/specs/templates-and-graphics.md, "The occasion library").
import { upgradeDesign } from '../model/migrate';
import { designSchema } from '../model/schema';
import { describeIssues, type DataFiles } from './bottleCatalog';
import type { Template } from './catalog';

function loadLibrary(files: DataFiles): Template[] {
  return Object.entries(files).map(([path, data]) => {
    const result = designSchema.safeParse(upgradeDesign(data));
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

export { OCCASIONS, occasionOf, type Occasion } from './occasions';

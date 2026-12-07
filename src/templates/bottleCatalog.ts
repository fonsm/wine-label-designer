// The built-in bottles: data files in ./data/bottles, checked with Zod when this module loads (a
// broken file stops the app and the tests with its file name), and the bottles the app offers.
// The files are imported one by one, not through Vite's import.meta.glob, so that the design
// format (src/model/migrate.ts, which converts older collar templates onto the bottle's collar
// sheet) also loads outside Vite, in the browser tests. bottleCatalog.test.ts checks that this
// list holds every file of the folder.
import { DEFAULT_BOTTLE_ID } from '../model/schema';
import { bottleFromParams, bottleParamsSchema, type BottleShape } from './bottles';
import bordeaux750 from './data/bottles/bordeaux-750.json' with { type: 'json' };
import champagne750 from './data/bottles/champagne-750.json' with { type: 'json' };
import schlegel750 from './data/bottles/schlegel-750.json' with { type: 'json' };

/** The built-in bottle files: path → parsed JSON. */
export const BOTTLE_FILES: DataFiles = {
  './data/bottles/bordeaux-750.json': bordeaux750,
  './data/bottles/champagne-750.json': champagne750,
  './data/bottles/schlegel-750.json': schlegel750,
};

/** File path → parsed JSON, as from import.meta.glob. */
export type DataFiles = Record<string, unknown>;

export const fileId = (path: string) =>
  path
    .split('/')
    .pop()
    ?.replace(/\.json$/, '') ?? path;

export function describeIssues(
  issues: readonly { path: PropertyKey[]; message: string }[],
): string {
  return issues
    .map((issue) => `${issue.path.map(String).join('.') || '(file)'}: ${issue.message}`)
    .join('; ');
}

/** Validates bottle files and builds their shapes, sorted by id. Throws on the first bad file. */
export function loadBottles(files: DataFiles): BottleShape[] {
  return Object.entries(files)
    .map(([path, data]) => {
      const result = bottleParamsSchema.safeParse(data);
      if (!result.success) {
        throw new Error(`Invalid bottle file ${path}: ${describeIssues(result.error.issues)}`);
      }
      if (result.data.id !== fileId(path)) {
        throw new Error(
          `Bottle file ${path} has id "${result.data.id}"; it must match the file name`,
        );
      }
      return bottleFromParams(result.data);
    })
    .sort((a, b) => a.id.localeCompare(b.id));
}

/** The built-in bottles. */
export const BOTTLES: readonly BottleShape[] = loadBottles(BOTTLE_FILES);

/** The bottles the app offers: the built-in ones, or the shop's when embedded (see src/embed). */
let active: readonly BottleShape[] = BOTTLES;

/** Offers these bottles instead of the built-in ones; null or an empty list restores them. */
export function setBottleCatalog(bottles: readonly BottleShape[] | null): void {
  active = bottles && bottles.length > 0 ? bottles : BOTTLES;
}

export function activeBottles(): readonly BottleShape[] {
  return active;
}

/** The bottle new designs start with: the default bottle, or the first one if it is not offered. */
export function defaultBottleId(): string {
  const first = active[0];
  if (!first) throw new Error('no bottles');
  return active.some((bottle) => bottle.id === DEFAULT_BOTTLE_ID) ? DEFAULT_BOTTLE_ID : first.id;
}

/** The shape for a design's bottleId; unknown ids (from files) fall back to the default bottle. */
export function bottleShape(id: string): BottleShape {
  const fallbackId = defaultBottleId();
  const found =
    active.find((bottle) => bottle.id === id) ?? active.find((bottle) => bottle.id === fallbackId);
  if (!found) throw new Error('default bottle missing');
  return found;
}

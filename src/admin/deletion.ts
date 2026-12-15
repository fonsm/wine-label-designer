// "Designs to delete" in the admin page (AGENTS.md, "My label designs", point 3): two Flow
// workflows put design files on a shop-wide list, the metaobject entry designs-to-delete with the
// JSON field files: files buyers removed in "My label designs", and older versions of a design 30
// days after their order was fulfilled (docs/specs/orders-and-designs.md, "My label designs"; docs/shopify/designs-to-delete-*).
// Flow cannot delete files itself; the shop owner deletes them here. Only files whose name is
// exactly order-<number>-design-<design ID>.json are ever touched.
import { z } from 'zod';

/** The one metaobject entry the workflows write. */
export const DESIGNS_TO_DELETE = {
  type: 'designs_to_delete',
  handle: 'designs-to-delete',
} as const;

export type DeletionReason = 'removed' | 'older version';

export interface DeletionEntry {
  /** The design file's name in the shop's Files. */
  file: string;
  reason: DeletionReason;
  /** ISO date (YYYY-MM-DD) the workflow put it on the list. */
  date: string;
}

const DESIGN_FILE =
  /^order-\d{1,10}-design-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.json$/;

/** A design file's name, exactly as "Copy label files" names it. */
export function isDesignFileName(name: string): boolean {
  return DESIGN_FILE.test(name);
}

const entrySchema = z.object({
  file: z.string().refine(isDesignFileName),
  reason: z.enum(['removed', 'older version']),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

/**
 * The list as the workflows store it. Anything else (no JSON list, an entry edited by hand
 * wrongly, a name that is not a design file) is left out, so it can never lead to a deletion.
 * A file listed twice counts once.
 */
export function parseDeletionList(value: string | null): DeletionEntry[] {
  if (!value) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  const entries: DeletionEntry[] = [];
  for (const item of parsed) {
    const entry = entrySchema.safeParse(item);
    if (entry.success && !entries.some((known) => known.file === entry.data.file)) {
      entries.push(entry.data);
    }
  }
  return entries;
}

export function serializeDeletionList(entries: readonly DeletionEntry[]): string {
  return JSON.stringify(entries.map(({ file, reason, date }) => ({ file, reason, date })));
}

/** A file's name from its URL in the shop's Files: the last part, without "?v=…". */
export function fileNameOfUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const last = parsed.pathname.split('/').pop();
  if (!last) return null;
  try {
    return decodeURIComponent(last);
  } catch {
    return null;
  }
}

/**
 * The files whose name is exactly the listed one. Shopify's search by file name also finds names
 * that only start alike, so each one is checked here.
 */
export function matchingFileIds(
  name: string,
  files: readonly { id: string; url: string | null }[],
): string[] {
  return files
    .filter((file) => file.url !== null && fileNameOfUrl(file.url) === name)
    .map((file) => file.id);
}

/** The list without the files dealt with; entries Flow added in the meantime stay. */
export function remainingEntries(
  current: readonly DeletionEntry[],
  done: ReadonlySet<string>,
): DeletionEntry[] {
  return current.filter((entry) => !done.has(entry.file));
}

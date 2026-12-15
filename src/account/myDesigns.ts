// "My label designs" in the shop's customer account (AGENTS.md, "My label designs";
// docs/specs/orders-and-designs.md, "My label designs"): the page's logic, tested here and copied into the Shopify app's Customer
// Account extension by its `npm run sync-designer` (the app repo's AGENTS.md). It imports nothing,
// so it runs there as it is. It only reads and changes the signed-in buyer's own fields
// wine_label.designs and wine_label.removed; it sends nothing itself.

/** One order's copy of a design, as the Flow workflow "Save label designs" stores it. */
export interface DesignEntry {
  designId: string;
  template: string;
  product: string;
  /** Missing in entries made before 2026-12-13. */
  productHandle: string | null;
  order: string;
  date: string;
  file: string;
}

/** A design as the page shows it: its latest version, and how often it was ordered. */
export interface DesignRow extends DesignEntry {
  count: number;
}

const DESIGN_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const DESIGN_FILE =
  /^order-\d{1,10}-design-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.json$/;

function parseArray(value: string | null): unknown[] | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

const text = (value: unknown): string => (typeof value === 'string' ? value : '');

function toEntry(item: unknown): DesignEntry | null {
  if (typeof item !== 'object' || item === null) return null;
  const raw = item as Record<string, unknown>;
  const designId = text(raw.designId);
  if (!DESIGN_ID.test(designId)) return null;
  const handle = text(raw.productHandle);
  return {
    designId,
    template: text(raw.template),
    product: text(raw.product),
    productHandle: handle === '' ? null : handle,
    order: text(raw.order),
    date: text(raw.date),
    file: text(raw.file),
  };
}

/** The buyer's list; entries without a valid design ID are left out. */
export function parseDesignList(value: string | null): DesignEntry[] {
  const items = parseArray(value) ?? [];
  return items.map(toEntry).filter((entry): entry is DesignEntry => entry !== null);
}

/**
 * Each design once: its latest version (the list grows at the end), with how often it was
 * ordered. The design ordered last comes first.
 */
export function groupDesigns(entries: readonly DesignEntry[]): DesignRow[] {
  const rows = new Map<string, DesignRow>();
  for (const entry of entries) {
    const count = (rows.get(entry.designId)?.count ?? 0) + 1;
    rows.delete(entry.designId);
    rows.set(entry.designId, { ...entry, count });
  }
  return [...rows.values()].reverse();
}

/**
 * "Use this design": the product page with only the design's ID. The page in the customer
 * account has no address of the shop of its own, so it is given (the Customer Account API's
 * shop.url). Null without an https address or the product's handle.
 */
export function designLink(shopUrl: string | null, row: DesignRow | undefined): string | null {
  if (!shopUrl || !row?.productHandle) return null;
  let base: URL;
  try {
    base = new URL(shopUrl);
  } catch {
    return null;
  }
  if (base.protocol !== 'https:') return null;
  return `${base.origin}/products/${encodeURIComponent(row.productHandle)}?design=${encodeURIComponent(row.designId)}`;
}

/**
 * "Remove": the new values of both fields. All versions of the design leave the list (other
 * entries stay exactly as they are); their design files join the removed ones, for the Flow
 * workflow "Collect removed designs". Throws if the list cannot be read, so nothing is lost.
 */
export function removeDesign(
  designsValue: string | null,
  removedValue: string | null,
  designId: string,
): { designs: string; removed: string } {
  const items = parseArray(designsValue);
  if (items === null) throw new Error('The list of label designs cannot be read.');
  const isThisDesign = (item: unknown) => toEntry(item)?.designId === designId;
  const removed = (parseArray(removedValue) ?? []).filter(
    (name): name is string => typeof name === 'string',
  );
  for (const item of items.filter(isThisDesign)) {
    const file = toEntry(item)?.file ?? '';
    if (DESIGN_FILE.test(file) && !removed.includes(file)) removed.push(file);
  }
  return {
    designs: JSON.stringify(items.filter((item) => !isThisDesign(item))),
    removed: JSON.stringify(removed),
  };
}

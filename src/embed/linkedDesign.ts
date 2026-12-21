// "Use this design" (AGENTS.md, "My label designs", point 2): the page in the customer account
// links to the product page with only the design's ID (?design=<ID>). For a signed-in buyer, the
// block writes their own list of designs into the page (design ID, order, the file's address in
// the shop's Files). The designer loads a design only if its ID is in that list: a GET request
// to Shopify's CDN or the shop's domain, without credentials, checked like "Open design", and
// the file must be that design. Signed out, or for an ID not in the list, nothing is loaded.
import * as z from 'zod/mini';
import { MAX_DESIGN_FILE_BYTES, parseDesignJson } from '../model/serialize';
import { labelKindOf, type Design, type LabelKind } from '../model/schema';
import { shopFileUrl } from '../util/shopFile';

const DESIGN_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** One design of the buyer's list, as the block writes it. */
export interface LinkedDesign {
  designId: string;
  /** The order it was last ordered with, for example "#1024". */
  order: string;
  /** The design file in the shop's Files, checked. */
  url: string;
}

const entrySchema = z.object({
  designId: z.string().check(z.regex(DESIGN_ID)),
  order: z.string().check(z.maxLength(40)),
  url: z.string().check(z.maxLength(2000)),
});

/** The design ID in the page's address (location.search), or null. */
export function linkedDesignId(search: string): string | null {
  const id = new URLSearchParams(search).get('design');
  return id !== null && DESIGN_ID.test(id) ? id : null;
}

/**
 * The latest version of the design in the buyer's own list (the list grows at the end), with
 * its file's address checked; null if the ID is not in the list, or there is no list.
 */
export function findLinkedDesign(
  designId: string | null,
  listJson: string | null,
  base: string,
): LinkedDesign | null {
  if (!designId || !listJson) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(listJson);
  } catch {
    return null;
  }
  if (!Array.isArray(raw)) return null;
  const matches = raw.flatMap((item) => {
    const entry = entrySchema.safeParse(item);
    return entry.success && entry.data.designId === designId ? [entry.data] : [];
  });
  const latest = matches.at(-1);
  if (!latest) return null;
  const url = shopFileUrl(latest.url, base);
  return url ? { designId, order: latest.order, url } : null;
}

export type LinkedDesignResult = { ok: true; design: Design } | { ok: false };

/** Loads the design file and checks it like "Open design". Never throws. */
export async function fetchLinkedDesign(
  link: LinkedDesign,
  fetchFn: (url: string, init?: RequestInit) => Promise<Response> = fetch,
  /** The kinds the product offers: a full cover only where there is one. */
  kinds: readonly LabelKind[] = ['label'],
): Promise<LinkedDesignResult> {
  try {
    const response = await fetchFn(link.url, { credentials: 'omit', mode: 'cors' });
    if (!response.ok) return { ok: false };
    if (Number(response.headers.get('content-length') ?? 0) > MAX_DESIGN_FILE_BYTES) {
      return { ok: false };
    }
    const text = await response.text();
    if (text.length > MAX_DESIGN_FILE_BYTES) return { ok: false };
    const result = parseDesignJson(text);
    if (!result.ok || result.design.designId !== link.designId) return { ok: false };
    if (!kinds.includes(labelKindOf(result.design))) return { ok: false };
    return { ok: true, design: result.design };
  } catch {
    return { ok: false };
  }
}

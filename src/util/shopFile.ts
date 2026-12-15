// The address of a file in the shop's Files (AGENTS.md, "Shop graphics" and "My label designs"):
// only Shopify's CDN or the page's own domain, over https. Only Shopify's file version (?v=…)
// may stay in the address, so a replaced file is not served from a cache; nothing else is ever
// sent along.

/** Where a shop's files are served from, besides the shop's own domain. */
const SHOPIFY_CDN_HOST = 'cdn.shopify.com';

/**
 * The file's absolute address, or null if it is not one of the shop's files. `base` is the
 * page's address (for relative and "//" addresses, as Liquid writes them).
 */
export function shopFileUrl(raw: string, base: string): string | null {
  let page: URL;
  let url: URL;
  try {
    page = new URL(base);
    url = new URL(raw, page);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || (url.host !== SHOPIFY_CDN_HOST && url.host !== page.host)) {
    return null;
  }
  if (!/^\?v=\d+$/.test(url.search)) url.search = '';
  url.hash = '';
  return url.href;
}

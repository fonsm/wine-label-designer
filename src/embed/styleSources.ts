// The photo styles' files in the shop (AGENTS.md, "Photo styles", point 2): the theme block
// writes their addresses in the shop's Files (Liquid `file_url`) into a JSON script when the shop
// offers photo styles. Each must be one of the shop's files (Shopify's CDN or the shop's domain,
// https); the hashes are the app's own, so a replaced file is refused when it is loaded.

import * as z from 'zod/mini';
import { shopFileUrl } from '../util/shopFile';
import { STYLE_FILE_CHECKS, STYLE_IDS } from '../styles/catalog';
import type { StyleFile, StyleSources } from '../styles/runner';

const blockSchema = z.object({
  runtime: z.string().check(z.maxLength(2000)),
  udnie: z.optional(z.unknown()),
  sketch: z.optional(z.unknown()),
  ink: z.optional(z.unknown()),
});

/**
 * The style files, or null: then no styles are offered (with a warning if the data is wrong). Each
 * style is offered only if the block names its file, so a block from before a new style (the theme
 * block and this script can be of different versions for a while) keeps the styles it knows.
 */
export function shopStyleSources(
  json: string | null | undefined,
  base: string,
  warnings: string[],
): StyleSources | null {
  const text = json?.trim() ?? '';
  if (text === '' || text === 'null') return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    warnings.push('The photo style files are not valid JSON; offering no styles.');
    return null;
  }
  const parsed = blockSchema.safeParse(data);
  if (!parsed.success) {
    warnings.push('The photo style files are incomplete; offering no styles.');
    return null;
  }
  const runtime = shopFileUrl(parsed.data.runtime, base);
  if (!runtime) {
    warnings.push("The photo styles' runtime is not one of the shop's files; offering no styles.");
    return null;
  }
  const models: Partial<Record<(typeof STYLE_IDS)[number], StyleFile>> = {};
  for (const style of STYLE_IDS) {
    const address = parsed.data[style];
    if (address === undefined || address === null) continue;
    const url =
      typeof address === 'string' && address.length <= 2000 ? shopFileUrl(address, base) : null;
    if (url) models[style] = { url, ...STYLE_FILE_CHECKS[style] };
    else warnings.push(`The photo style "${style}" is not one of the shop's files; left out.`);
  }
  if (Object.keys(models).length === 0) {
    warnings.push('The photo style files name no style; offering no styles.');
    return null;
  }
  return { runtime: { url: runtime, ...STYLE_FILE_CHECKS.runtime }, models };
}

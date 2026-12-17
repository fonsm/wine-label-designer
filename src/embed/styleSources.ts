// The photo styles' files in the shop (AGENTS.md, "Photo styles", point 2): the theme block
// writes their addresses in the shop's Files (Liquid `file_url`) into a JSON script when the shop
// offers photo styles. Each must be one of the shop's files (Shopify's CDN or the shop's domain,
// https); the hashes are the app's own, so a replaced file is refused when it is loaded.

import { z } from 'zod';
import { shopFileUrl } from '../util/shopFile';
import { STYLE_FILE_CHECKS } from '../styles/catalog';
import type { StyleSources } from '../styles/runner';

const blockSchema = z.object({
  runtime: z.string().max(2000),
  mosaic: z.string().max(2000),
  udnie: z.string().max(2000),
});

/** The style files, or null: then no styles are offered (with a warning if the data is wrong). */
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
  const mosaic = shopFileUrl(parsed.data.mosaic, base);
  const udnie = shopFileUrl(parsed.data.udnie, base);
  if (!runtime || !mosaic || !udnie) {
    warnings.push("A photo style file is not one of the shop's files; offering no styles.");
    return null;
  }
  return {
    runtime: { url: runtime, ...STYLE_FILE_CHECKS.runtime },
    models: {
      mosaic: { url: mosaic, ...STYLE_FILE_CHECKS.mosaic },
      udnie: { url: udnie, ...STYLE_FILE_CHECKS.udnie },
    },
  };
}

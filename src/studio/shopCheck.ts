// The label studio's shop mode, for `npm run studio:shop check` (scripts/studio-shop.mjs): checks
// and draws Claude Code's local ideas with the admin page's own check (src/admin/ideaCheck.ts), so
// an idea passes here exactly when it passes in the shop owner's admin page, at the label size its
// request expects. Nothing is sent anywhere. Not part of the build.
import '../fonts/fonts.css';
import { IDEA_PREVIEW_PX, checkIdea, type IdeaCheckResult } from '../admin/ideaCheck';
import type { IdeaDetails } from '../admin/templateIdeas';
import type { Design } from '../model/schema';
import type { LabelSize } from '../print/geometry';
import { LabelRenderer, prepareDesign } from '../render/renderLabel';
import type { PhotoFilter } from './candidate';
import { hasPhotoSpot, withSamplePhoto } from './samplePhoto';

export interface ShopCheckItem {
  dir: string;
  details: IdeaDetails;
  design: Design;
  labelSize: LabelSize;
  /** The filter its photo spot is made for (candidate.json), if any. */
  photoFilter?: PhotoFilter;
  /** The ids among the others it may look like: the same design at other label sizes. */
  related: readonly string[];
}

export type ShopCheckResult = IdeaCheckResult & { dir: string; photoPreview: string | null };

/** The idea with a sample photo in its photo spot, or null without one. */
async function photoPreviewOf({ design, photoFilter }: ShopCheckItem): Promise<string | null> {
  if (!hasPhotoSpot(design)) return null;
  const filled = await withSamplePhoto(design, photoFilter ?? 'original');
  await prepareDesign(filled);
  const renderer = new LabelRenderer();
  try {
    return renderer.draw(filled, IDEA_PREVIEW_PX).toDataURL('image/png');
  } finally {
    renderer.dispose();
  }
}

/** One after the other: each check draws with its own renderer. */
async function checkShopIdeas(
  items: readonly ShopCheckItem[],
  others: readonly { id: string; design: Design }[],
): Promise<ShopCheckResult[]> {
  const results: ShopCheckResult[] = [];
  for (const item of items) {
    const compared = others.filter((other) => !item.related.includes(other.id));
    const checked = await checkIdea(item, compared, item.labelSize);
    results.push({ dir: item.dir, ...checked, photoPreview: await photoPreviewOf(item) });
  }
  return results;
}

(window as unknown as { checkShopIdeas: typeof checkShopIdeas }).checkShopIdeas = checkShopIdeas;

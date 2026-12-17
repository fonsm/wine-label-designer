// The label studio's shop mode, for `npm run studio:shop check` (scripts/studio-shop.mjs): checks
// and draws Claude Code's local ideas with the admin page's own check (src/admin/ideaCheck.ts), so
// an idea passes here exactly when it passes in the shop owner's admin page, at the label size its
// request expects. Nothing is sent anywhere. Not part of the build.
import '../fonts/fonts.css';
import { checkIdea, type IdeaCheckResult } from '../admin/ideaCheck';
import type { IdeaDetails } from '../admin/templateIdeas';
import type { Design } from '../model/schema';
import type { LabelSize } from '../print/geometry';

export interface ShopCheckItem {
  dir: string;
  details: IdeaDetails;
  design: Design;
  labelSize: LabelSize;
}

export type ShopCheckResult = IdeaCheckResult & { dir: string };

/** One after the other: each check draws with its own renderer. */
async function checkShopIdeas(
  items: readonly ShopCheckItem[],
  others: readonly { id: string; design: Design }[],
): Promise<ShopCheckResult[]> {
  const results: ShopCheckResult[] = [];
  for (const item of items) {
    results.push({ dir: item.dir, ...(await checkIdea(item, others, item.labelSize)) });
  }
  return results;
}

(window as unknown as { checkShopIdeas: typeof checkShopIdeas }).checkShopIdeas = checkShopIdeas;

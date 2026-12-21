// The full-cover cards of the admin's "Templates" gallery (docs/specs/admin.md, "Full-cover
// templates"). Full covers come only from the shop (the library has none), so each entry is its
// own card. On a bottle with a full cover a card is offered (in `full_cover_templates`), ready
// (made for this design area) or to be adjusted (another size); on other bottles it is nothing.
// Pure functions; the label cards stay in families.ts.
import { parseDesignJson } from '../model/serialize';
import { templateOccasion } from '../templates/occasions';
import type { AdminBottle, AdminTemplate } from './api';
import {
  bottleState,
  previewVersion,
  type BottleState,
  type TemplateFamily,
  type TemplateVersion,
} from './families';
import { adminFullCover } from './fullCover';
import { sameLabelSize } from './templateIdeas';

const COVER_KEY = 'cover:';

export const isCoverFamily = (family: TemplateFamily): boolean => family.key.startsWith(COVER_KEY);

/** One card per full-cover template; a template that is no full cover is a broken card. */
export function fullCoverFamilies(templates: readonly AdminTemplate[]): TemplateFamily[] {
  return templates.map((shop) => {
    const loaded = parseDesignJson(JSON.stringify(shop.design), 'fullCover');
    const design = loaded.ok ? loaded.design : null;
    return {
      key: `${COVER_KEY}${shop.id}`,
      name: shop.name,
      occasion: templateOccasion(shop.occasion, design?.templateId ?? ''),
      chosenOccasion: shop.occasion ?? null,
      versions: [{ size: design?.labelSize ?? null, design, shop }],
    };
  });
}

/** The design area of the bottle's full cover, or null if it has none that fits. */
export function designAreaOf(bottle: AdminBottle) {
  const found = adminFullCover(bottle);
  return found && 'offer' in found ? found.offer.designArea : null;
}

const hasDesign = (
  version: TemplateVersion,
): version is TemplateVersion & { design: NonNullable<TemplateVersion['design']> } =>
  version.design !== null;

/** What a full-cover card is, or can be, on a bottle; null where the bottle has no full cover. */
function coverState(family: TemplateFamily, bottle: AdminBottle): BottleState | null {
  const listed = bottle.fullCover?.templateIds ?? [];
  const ids = family.versions.flatMap(({ shop }) =>
    shop && listed.includes(shop.id) ? [shop.id] : [],
  );
  if (ids.length > 0) return { kind: 'offered', ids };
  const area = designAreaOf(bottle);
  if (!area) return null;
  const ready = family.versions.find((version) => sameLabelSize(area, version.size));
  if (ready) return { kind: 'ready', version: ready };
  const from = family.versions.find(hasDesign);
  return from ? { kind: 'adjust', from } : { kind: 'broken' };
}

/** What a card of either kind is, or can be, on a bottle; null: not for this bottle. */
export function familyState(family: TemplateFamily, bottle: AdminBottle): BottleState | null {
  return isCoverFamily(family) ? coverState(family, bottle) : bottleState(family, bottle);
}

export const familyOnBottle = (family: TemplateFamily, bottle: AdminBottle): boolean =>
  familyState(family, bottle)?.kind === 'offered';

/** The version a card shows: a full cover its own, a label the chosen bottle's (families.ts). */
export function cardVersion(
  family: TemplateFamily,
  bottle: AdminBottle | null,
): TemplateVersion | undefined {
  return isCoverFamily(family) ? family.versions[0] : previewVersion(family, bottle);
}

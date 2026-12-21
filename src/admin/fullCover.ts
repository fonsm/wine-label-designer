// Full-cover templates in the admin (docs/specs/full-cover-label.md, "In the admin page"): the
// shop owner designs the design area with the fixed panel locked beside it. A template is not tied
// to a product, so the panel shows the spec's dummy wine; the shop shows each product's own.
import { resizeLabel } from '../editor/operations';
import { DUMMY_WINE_INFO } from '../fullCover/dummyWine';
import { asFullCover } from '../fullCover/design';
import type { FullCoverOffer } from '../fullCover/offer';
import { DEFAULT_LABEL_LANGUAGE, parseWineInfo } from '../fullCover/wineInfo';
import { createEmptyDesign, type Design } from '../model/schema';
import { parseDesignJson } from '../model/serialize';
import { fullCoverGeometry } from '../print/geometry';
import { bottleShape } from '../templates/catalog';
import { FULL_COVER_FIELDS, type AdminBottle, type AdminTemplate } from './api';

/**
 * The bottle's full cover with the dummy wine, or why it has none (for the shop owner), or null
 * when the bottle has no full-cover field at all.
 */
export function adminFullCover(
  bottle: AdminBottle,
): { offer: FullCoverOffer } | { problem: string } | null {
  if (!bottle.fullCover) return null;
  const { size } = bottle.fullCover;
  if (!size) return { problem: `set all three fields: ${FULL_COVER_FIELDS.join(', ')}` };
  const cover = fullCoverGeometry(size, bottleShape(bottle.shape));
  if ('problem' in cover) return cover;
  const info = parseWineInfo(DUMMY_WINE_INFO, DEFAULT_LABEL_LANGUAGE);
  if ('problems' in info)
    throw new Error(`the dummy wine is incomplete: ${info.problems.join('; ')}`);
  return { offer: { ...cover, wine: info.wine, labelLanguage: DEFAULT_LABEL_LANGUAGE } };
}

/**
 * The design to edit: the saved full-cover template (null if it is no full cover), a design a new
 * one starts from (a copy), or a new empty one with a white panel; at the bottle's design area and
 * with its shape.
 */
export function fullCoverTemplateDesign(
  template: AdminTemplate | Design | null,
  offer: FullCoverOffer,
  shape: string,
): Design | null {
  let design = asFullCover(createEmptyDesign());
  if (template && 'format' in template) design = asFullCover(template);
  else if (template) {
    const loaded = parseDesignJson(JSON.stringify(template.design), 'fullCover');
    if (!loaded.ok) return null;
    design = loaded.design;
  }
  return { ...resizeLabel(design, offer.designArea), bottleId: shape };
}

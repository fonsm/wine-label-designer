// The full-cover cards of the admin's "Templates" gallery (docs/specs/admin.md, "Full-cover
// templates"): one card per shop entry, and what each can do on a bottle with a full cover.
import { describe, expect, it } from 'vitest';
import { createEmptyDesign, CURRENT_SCHEMA_VERSION } from '../model/schema';
import type { AdminBottle, AdminTemplate } from './api';
import {
  cardVersion,
  familyOnBottle,
  familyState,
  fullCoverFamilies,
  isCoverFamily,
} from './coverFamilies';
import type { TemplateFamily } from './families';

/** A Schlegel bottle; its full cover's design area is 120 × 110 mm (247 wide, panel 127). */
const bottle = (patch: Partial<AdminBottle> = {}): AdminBottle => ({
  id: 'gid://shopify/Metaobject/3',
  handle: 'riesling',
  name: 'Riesling',
  shape: 'schlegel-750',
  labelSize: null,
  templateIds: [],
  collar: false,
  collarHeightMm: null,
  collarTemplateIds: [],
  glassColor: null,
  capsuleColor: null,
  fullCover: { size: { widthMm: 247, heightMm: 110, panelWidthMm: 127 }, templateIds: [] },
  ...patch,
});

const cover = (id: string, size: { widthMm: number; heightMm: number }, occasion?: string) =>
  ({
    id,
    handle: id,
    name: `Cover ${id}`,
    design: {
      ...createEmptyDesign(),
      schemaVersion: CURRENT_SCHEMA_VERSION,
      labelSize: size,
      labelKind: 'fullCover',
      fullCover: { panelColor: '#1f4d2b' },
    },
    ...(occasion && { occasion }),
  }) as AdminTemplate;

const AREA = { widthMm: 120, heightMm: 110 };

const only = (families: TemplateFamily[]) => {
  const [family] = families;
  if (!family) throw new Error('no card');
  return family;
};

describe('fullCoverFamilies', () => {
  it('makes one card per full-cover template, at its design area, with its occasion', () => {
    const families = fullCoverFamilies([cover('80', AREA, 'wedding'), cover('81', AREA)]);
    expect(families.map((family) => family.name)).toEqual(['Cover 80', 'Cover 81']);
    expect(families.every(isCoverFamily)).toBe(true);
    expect(families[0]).toMatchObject({
      occasion: 'wedding',
      chosenOccasion: 'wedding',
      versions: [{ size: AREA, shop: { id: '80' } }],
    });
    expect(families[1]?.chosenOccasion).toBeNull();
  });

  it('a template that is no full cover is a broken card, never a label', () => {
    const broken = { ...cover('82', AREA), design: 'not a design' };
    expect(only(fullCoverFamilies([broken])).versions[0]).toMatchObject({
      size: null,
      design: null,
    });
  });
});

describe('familyState of a full-cover card', () => {
  const family = only(fullCoverFamilies([cover('80', AREA)]));

  it('is offered on a bottle that lists it in full_cover_templates', () => {
    const on = bottle({
      fullCover: { size: bottle().fullCover?.size ?? null, templateIds: ['80'] },
    });
    expect(familyState(family, on)).toEqual({ kind: 'offered', ids: ['80'] });
    expect(familyOnBottle(family, on)).toBe(true);
    // Being in the label list does not count.
    expect(familyOnBottle(family, bottle({ templateIds: ['80'] }))).toBe(false);
  });

  it("is ready where the bottle's design area has its size", () => {
    expect(familyState(family, bottle())).toMatchObject({ kind: 'ready' });
  });

  it('is to be adjusted where the design area has another size', () => {
    // The same bottle with a 117 mm panel: a design area of 130 × 110 mm.
    const wider = bottle({
      fullCover: { size: { widthMm: 247, heightMm: 110, panelWidthMm: 117 }, templateIds: [] },
    });
    expect(familyState(family, wider)).toMatchObject({ kind: 'adjust', from: { size: AREA } });
  });

  it('is nothing on a bottle without a full cover, or whose full cover does not fit', () => {
    expect(familyState(family, bottle({ fullCover: undefined }))).toBeNull();
    const tooShort = { widthMm: 200, heightMm: 110, panelWidthMm: 127 };
    expect(
      familyState(family, bottle({ fullCover: { size: tooShort, templateIds: [] } })),
    ).toBeNull();
  });

  it('the card shows its own design, whatever bottle is chosen', () => {
    expect(cardVersion(family, bottle())?.shop?.id).toBe('80');
  });
});

import { describe, expect, it } from 'vitest';
import type { Design } from '../model/schema';
import { sampleDesign, sampleText } from '../studio/testing';
import { LIBRARY, OCCASIONS } from '../templates/library';
import { TEMPLATES } from '../templates/catalog';
import type { AdminBottle, AdminTemplate } from './api';
import {
  bottleState,
  familyOn,
  previewVersion,
  templateFamilies,
  type TemplateFamily,
} from './families';

const bottle = (
  height: number | null,
  templateIds: string[] = [],
  patch: Partial<AdminBottle> = {},
): AdminBottle => ({
  id: `bottle-${String(height)}`,
  handle: 'b',
  name: 'Bottle',
  shape: 'bordeaux-750',
  labelSize: height === null ? null : { widthMm: 90, heightMm: height },
  templateIds,
  collar: false,
  collarHeightMm: null,
  collarTemplateIds: [],
  glassColor: null,
  capsuleColor: null,
  ...patch,
});

const libraryDesignOf = (id: string, heightMm: number): Design => {
  const found = LIBRARY.find(
    (each) => each.id === id && each.design.labelSize.heightMm === heightMm,
  );
  if (!found) throw new Error(id);
  return found.design;
};
const shopTemplate = (id: string, name: string, design: unknown): AdminTemplate => ({
  id,
  handle: id,
  name,
  design,
});
/** A label of the shop's own at a height, with its own text. */
const own = (heightMm: number, text = 'Weingut Morgentau', templateId = 'own'): Design => ({
  ...sampleDesign([{ ...sampleText('estate', { x: 8, y: 8, width: 74 }), text }]),
  templateId,
  labelSize: { widthMm: 90, heightMm },
});
const libraryOrder = () => Object.values(OCCASIONS).flat();
const english = (id: string) => (id === 'nussknacker' ? 'Nutcracker' : id);
const familiesOf = (templates: AdminTemplate[]) => templateFamilies(templates, english);
const byName = (families: TemplateFamily[], name: string) =>
  families.filter((family) => family.name === name);
const shopIds = (family: TemplateFamily | undefined) =>
  family?.versions.flatMap((version) => (version.shop ? [version.shop.id] : []));

describe('templateFamilies', () => {
  it('makes one card of each library template, with all its label sizes', () => {
    const families = familiesOf([]);
    const builtIn = TEMPLATES.length - 1; // without the empty label
    expect(families).toHaveLength(82 + builtIn);
    const [nutcracker, ...more] = byName(families, 'Nutcracker');
    expect(more).toEqual([]);
    expect(nutcracker?.occasion).toBe('christmas');
    const heights = LIBRARY.filter((each) => each.id === 'nussknacker').map(
      (each) => each.design.labelSize.heightMm,
    );
    expect(nutcracker?.versions.map((version) => version.size?.heightMm).sort()).toEqual(
      heights.sort(),
    );
    expect(shopIds(nutcracker)).toEqual([]);
  });

  it("puts the shop's entry in place of the library's version, under the shop's name", () => {
    const families = familiesOf([
      shopTemplate('1', 'Christmas guard', libraryDesignOf('nussknacker', 120)),
    ]);
    expect(byName(families, 'Nutcracker')).toEqual([]);
    const [family] = byName(families, 'Christmas guard');
    expect(shopIds(family)).toEqual(['1']);
    expect(family?.versions.filter((version) => version.size?.heightMm === 120)).toHaveLength(1);
    expect(family?.versions.some((version) => version.size?.heightMm === 110)).toBe(true);
  });

  it('keeps a library template edited in the shop on its card, as long as it keeps its name', () => {
    const edited = { ...own(120), templateId: 'nussknacker' };
    // The name in the other language counts too.
    const families = familiesOf([shopTemplate('1', 'Nussknacker', edited)]);
    const [family] = byName(families, 'Nussknacker');
    expect(family?.occasion).toBe('christmas');
    expect(shopIds(family)).toEqual(['1']);
    expect(byName(families, 'Nutcracker')).toEqual([]);
  });

  it('never hides a library template behind another label of the same name and size', () => {
    const families = familiesOf([shopTemplate('1', 'Nutcracker', own(120))]);
    expect(byName(families, 'Nutcracker')).toHaveLength(2);
  });

  it("joins the shop's templates of one name in different label sizes", () => {
    const families = familiesOf([
      shopTemplate('1', 'Riesling', own(120)),
      shopTemplate('2', 'riesling ', own(100)),
      // The same size again: another label, so a card of its own.
      shopTemplate('3', 'Riesling', own(100, 'Other')),
    ]);
    const cards = families.filter((family) => family.name.trim().toLowerCase() === 'riesling');
    expect(cards.map(shopIds)).toEqual([['1', '2'], ['3']]);
    expect(cards[0]?.occasion).toBe('more');
  });

  it('never joins templates that only have the name new ones get', () => {
    const families = familiesOf([
      shopTemplate('1', 'Neue Vorlage', own(120)),
      shopTemplate('2', 'Neue Vorlage', own(100)),
    ]);
    expect(byName(families, 'Neue Vorlage')).toHaveLength(2);
  });

  it("starts with the shop's own templates, then follows the library's occasions", () => {
    const families = familiesOf([
      shopTemplate('1', 'Christmas guard', libraryDesignOf('nussknacker', 120)),
      shopTemplate('2', 'Riesling', own(120)),
    ]);
    expect(families[0]?.name).toBe('Riesling');
    const ids = families.slice(1).map((family) => family.key.replace('library:', ''));
    const order = libraryOrder();
    expect(ids.slice(0, order.length)).toEqual(order);
  });

  it("has the occasion buyers see: the shop's choice, else the library's for its design", () => {
    const families = familiesOf([
      { ...shopTemplate('1', 'Mine', own(120)), occasion: 'wedding' },
      shopTemplate('2', 'Guard', own(120, 'Frohes Fest', 'nussknacker')),
      shopTemplate('3', 'Plain', own(120, 'Plain')),
    ]);
    const occasion = (name: string) => byName(families, name)[0]?.occasion;
    expect(occasion('Mine')).toBe('wedding');
    expect(occasion('Guard')).toBe('christmas');
    expect(occasion('Plain')).toBe('more');
    expect(byName(families, 'Mine')[0]?.chosenOccasion).toBe('wedding');
    expect(byName(families, 'Guard')[0]?.chosenOccasion).toBeNull();
  });

  it('shows a broken template too, so it can be taken off its bottles', () => {
    const [family] = byName(familiesOf([shopTemplate('1', 'Broken', { no: 'design' })]), 'Broken');
    expect(family?.versions).toEqual([
      { size: null, design: null, shop: expect.objectContaining({ id: '1' }) as unknown },
    ]);
  });
});

describe('bottleState', () => {
  const families = familiesOf([
    shopTemplate('1', 'Riesling', own(120)),
    shopTemplate('2', 'Riesling', own(110)),
    shopTemplate('9', 'Broken', null),
  ]);
  const [riesling] = byName(families, 'Riesling');
  const [nutcracker] = byName(families, 'Nutcracker');
  const [broken] = byName(families, 'Broken');
  if (!riesling || !nutcracker || !broken) throw new Error('families');

  it('offered: the bottle has one of its versions, whatever its size', () => {
    expect(bottleState(riesling, bottle(120, ['5', '1']))).toEqual({ kind: 'offered', ids: ['1'] });
    expect(bottleState(riesling, bottle(100, ['1', '2'])).kind).toBe('offered');
    expect(familyOn(riesling, bottle(120, ['2']))).toBe(true);
    expect(familyOn(riesling, bottle(120, ['5']))).toBe(false);
  });

  it("ready: a version of exactly the bottle's label size, in the shop or the library", () => {
    const state = bottleState(riesling, bottle(110));
    expect(state).toMatchObject({ kind: 'ready', version: { shop: { id: '2' } } });
    expect(bottleState(nutcracker, bottle(110))).toMatchObject({
      kind: 'ready',
      version: { shop: null },
    });
    // Without a size, a bottle counts as 90 x 120 mm, as in the editor.
    expect(bottleState(riesling, bottle(null))).toMatchObject({
      kind: 'ready',
      version: { shop: { id: '1' } },
    });
  });

  it('recreate: the same width, from the next higher version, else the highest', () => {
    const from = (height: number) => {
      const state = bottleState(riesling, bottle(height));
      return state.kind === 'recreate' ? state.from.shop?.id : state.kind;
    };
    expect(from(100)).toBe('2');
    expect(from(115)).toBe('1');
    expect(from(130)).toBe('1');
  });

  it('adjust: another label width is laid out by hand; broken: nothing to lay out', () => {
    const wide = bottle(120, [], { labelSize: { widthMm: 100, heightMm: 120 } });
    expect(bottleState(riesling, wide)).toMatchObject({
      kind: 'adjust',
      from: { shop: { id: '1' } },
    });
    expect(bottleState(broken, bottle(120))).toEqual({ kind: 'broken' });
    expect(bottleState(broken, bottle(120, ['9']))).toEqual({ kind: 'offered', ids: ['9'] });
  });
});

describe('previewVersion', () => {
  it('shows the version a chosen bottle has or would get, else the highest', () => {
    const [family] = byName(
      familiesOf([
        shopTemplate('1', 'Riesling', own(120)),
        shopTemplate('2', 'Riesling', own(110)),
      ]),
      'Riesling',
    );
    if (!family) throw new Error('family');
    expect(previewVersion(family, null)?.shop?.id).toBe('1');
    expect(previewVersion(family, bottle(110))?.shop?.id).toBe('2');
    expect(previewVersion(family, bottle(120, ['2']))?.shop?.id).toBe('2');
    expect(previewVersion(family, bottle(100))?.shop?.id).toBe('1');
  });
});

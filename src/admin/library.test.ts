import { describe, expect, it } from 'vitest';
import type { AdminBottle } from './api';
import { TemplateNotLinkedError } from './api';
import {
  addFromLibrary,
  byOccasion,
  libraryDesign,
  libraryNames,
  libraryTemplates,
  libraryTemplatesFor,
  onBottle,
  sameLabel,
} from './library';

const bottle: AdminBottle = {
  id: 'gid://shopify/Metaobject/1',
  name: 'Schlegel olive',
  shape: 'schlegel-750',
  labelSize: { widthMm: 90, heightMm: 120 },
  templateIds: ['gid://shopify/Metaobject/10'],
  collar: false,
  collarHeightMm: null,
  collarTemplateIds: [],
} as unknown as AdminBottle;

const templateOf = (id: string) => {
  const found = libraryTemplates().find((each) => each.id === id);
  if (!found) throw new Error(id);
  return found;
};
const item = (id: string) => ({ name: id, design: libraryDesign(templateOf(id), bottle) });

interface Entry {
  id: string;
  handle: string;
  fields: { key: string; value: string }[];
}

/** A shop that keeps its templates and answers the Admin API. */
function shop(entries: Entry[], options: { refuse?: string; refuseLink?: boolean } = {}) {
  const links: string[][] = [];
  const fetch = (_url: string, init?: RequestInit) => {
    const { query, variables } = JSON.parse(init?.body as string) as {
      query: string;
      variables: { metaobject: { fields: { key: string; value: string }[] } };
    };
    let data: unknown;
    const refused = { metaobject: null, userErrors: [{ message: 'No.' }] };
    if (query.includes('metaobjectDefinitions')) {
      data = {
        metaobjectDefinitions: { nodes: [{ type: 'label_template', name: 'Label template' }] },
      };
    } else if (query.includes('metaobjects(type')) {
      data = { metaobjects: { nodes: entries } };
    } else if (query.includes('metaobjectCreate')) {
      const { fields } = variables.metaobject;
      if (options.refuse !== undefined && fields[0]?.value === options.refuse) {
        data = { metaobjectCreate: refused };
      } else {
        const id = `gid://shopify/Metaobject/new-${String(entries.length)}`;
        entries.push({ id, handle: id, fields });
        data = { metaobjectCreate: { metaobject: { id }, userErrors: [] } };
      }
    } else if (options.refuseLink) {
      data = { metaobjectUpdate: refused };
    } else {
      links.push(JSON.parse(variables.metaobject.fields[0]?.value ?? '[]') as string[]);
      data = { metaobjectUpdate: { metaobject: { id: bottle.id }, userErrors: [] } };
    }
    return Promise.resolve(new Response(JSON.stringify({ data }), { status: 200 }));
  };
  return { fetch, links, entries };
}

describe('the template library for a bottle', () => {
  it('has every built-in template but the empty label', () => {
    const ids = libraryTemplates().map((each) => each.id);
    expect(ids).toContain('classic');
    expect(ids).not.toContain('blank');
  });

  it('offers a bottle only the templates made for exactly its label size', () => {
    const sized = (widthMm: number, heightMm: number) =>
      libraryTemplatesFor({ ...bottle, labelSize: { widthMm, heightMm } }).map((each) => each.id);
    expect(sized(90, 120)).toContain('classic');
    expect(sized(90, 120)).not.toContain('blank');
    expect(sized(100, 120)).toEqual([]);
    expect(sized(120, 90)).toEqual([]);
  });

  it('offers a bottle without a label size the standard ones, as the editor uses that size', () => {
    const ids = libraryTemplatesFor({ ...bottle, labelSize: null }).map((each) => each.id);
    expect(ids).toContain('classic');
  });

  it('offers the occasion library at the label size of each bottle', () => {
    const sized = (heightMm: number) =>
      libraryTemplatesFor({ ...bottle, labelSize: { widthMm: 90, heightMm } });
    for (const heightMm of [100, 110, 120]) {
      const found = sized(heightMm).filter((each) => each.id === 'nussknacker');
      expect(found.map((each) => each.design.labelSize.heightMm)).toEqual([heightMm]);
    }
    expect(sized(100)).toHaveLength(82);
    expect(sized(110)).toHaveLength(82);
    expect(sized(120)).toHaveLength(82 + 15);
  });

  it('groups them by occasion, without empty groups; the built-in ones come last', () => {
    const groups = byOccasion([{ id: 'classic' }, { id: 'nussknacker' }, { id: 'plopp' }]);
    expect(groups).toEqual([
      { occasion: 'newYear', templates: [{ id: 'plopp' }] },
      { occasion: 'christmas', templates: [{ id: 'nussknacker' }] },
      { occasion: 'more', templates: [{ id: 'classic' }] },
    ]);
  });

  it('knows a template by its name in each language', () => {
    expect(libraryNames('nussknacker')).toContain('Nussknacker');
    expect(libraryNames('nussknacker')).toContain('Nutcracker');
    expect(libraryNames('classic')).toContain('Klassisch');
  });

  it("saves a template unchanged, with the bottle's shape", () => {
    const template = templateOf('classic');
    expect(libraryDesign(template, bottle)).toEqual({
      ...template.design,
      bottleId: 'schlegel-750',
    });
  });

  it('knows the same label again on another bottle, and a changed one not', () => {
    const { design } = item('classic');
    expect(sameLabel(design, { ...design, bottleId: 'bordeaux-750' })).toBe(true);
    expect(sameLabel(design, { ...design, elements: design.elements.slice(1) })).toBe(false);
    expect(sameLabel(design, item('modern').design)).toBe(false);
  });
});

describe('onBottle (what the library no longer offers)', () => {
  const names = ['Klassisch', 'Classic'];
  const { design } = item('classic');
  const changed = { ...design, elements: design.elements.slice(1) };
  const stored = (name: string, content: unknown) => [
    { id: '1', handle: 'h', name, design: content },
  ];

  it('is the same label, whatever its name', () => {
    expect(onBottle(stored('Gold', design), design, names)).toBe(true);
  });

  it('is also the template edited afterwards, as long as it keeps its name in either language', () => {
    expect(onBottle(stored('Klassisch', changed), design, names)).toBe(true);
    expect(onBottle(stored('Classic', changed), design, names)).toBe(true);
  });

  it('is not another label made from it under its own name, nor another template', () => {
    expect(onBottle(stored('Gold', changed), design, names)).toBe(false);
    expect(onBottle(stored('Classic', item('modern').design), design, names)).toBe(false);
    expect(onBottle([], design, names)).toBe(false);
  });
});

describe('addFromLibrary', () => {
  it("creates each template and links them all at once, after the bottle's others", async () => {
    const { fetch, links, entries } = shop([]);
    const result = await addFromLibrary(bottle, [item('classic'), item('modern')], fetch);
    expect(entries.map((entry) => entry.fields[0]?.value)).toEqual(['classic', 'modern']);
    expect(links).toEqual([[...bottle.templateIds, ...entries.map((entry) => entry.id)]]);
    expect(result.ids).toEqual(links[0]);
    expect(result.failed).toBeNull();
  });

  it('links the template the shop already has instead of creating a copy', async () => {
    const { design } = item('classic');
    const fields = [
      { key: 'name', value: 'Our classic' },
      { key: 'design', value: JSON.stringify({ ...design, bottleId: 'bordeaux-750' }) },
    ];
    const { fetch, links, entries } = shop([
      { id: 'gid://shopify/Metaobject/77', handle: 'our-classic', fields },
    ]);
    await addFromLibrary(bottle, [item('classic')], fetch);
    expect(entries).toHaveLength(1);
    expect(links).toEqual([[...bottle.templateIds, 'gid://shopify/Metaobject/77']]);
  });

  it('links an entry of the shop given with the item, though the label is another one', async () => {
    const { fetch, links, entries } = shop([]);
    const template = { id: 'gid://shopify/Metaobject/5', handle: 'x', name: 'Own', design: {} };
    const result = await addFromLibrary(bottle, [{ ...item('classic'), template }], fetch);
    expect(entries).toEqual([]);
    expect(links).toEqual([[...bottle.templateIds, 'gid://shopify/Metaobject/5']]);
    expect(result.added).toEqual([template]);
  });

  it("keeps the occasion the shop owner chose for the template's other sizes", async () => {
    const { fetch, entries } = shop([]);
    const items = [{ ...item('classic'), occasion: 'wedding' as const }, item('modern')];
    const result = await addFromLibrary(bottle, items, fetch);
    const occasions = entries.map(
      (entry) => entry.fields.find((field) => field.key === 'occasion')?.value,
    );
    expect(occasions).toEqual(['wedding', undefined]);
    expect(result.added.map((template) => template.occasion)).toEqual(['wedding', undefined]);
  });

  it('when the shop refuses one, the ones before it are still added', async () => {
    const { fetch, links } = shop([], { refuse: 'elegant' });
    const items = [item('classic'), item('elegant'), item('modern')];
    const result = await addFromLibrary(bottle, items, fetch);
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveLength(2);
    expect(result.ids).toEqual(links[0]);
    expect(result.failed).toBeInstanceOf(Error);
  });

  it('when the bottle refuses the list, trying again creates no second copies', async () => {
    const first = shop([], { refuseLink: true });
    await expect(addFromLibrary(bottle, [item('classic')], first.fetch)).rejects.toBeInstanceOf(
      TemplateNotLinkedError,
    );
    const again = shop(first.entries);
    await addFromLibrary(bottle, [item('classic')], again.fetch);
    expect(again.entries).toHaveLength(1);
    expect(again.links).toHaveLength(1);
  });

  it('a template already on the bottle is not linked twice', async () => {
    const { design } = item('classic');
    const fields = [
      { key: 'name', value: 'Classic' },
      { key: 'design', value: JSON.stringify(design) },
    ];
    const { fetch, links } = shop([{ id: 'gid://shopify/Metaobject/10', handle: 'c', fields }]);
    const result = await addFromLibrary(bottle, [item('classic')], fetch);
    expect(links).toEqual([]);
    expect(result.ids).toEqual(bottle.templateIds);
  });
});

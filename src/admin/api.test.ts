import { describe, expect, it } from 'vitest';
import {
  ADMIN_GRAPHQL_URL,
  AdminApiError,
  MAX_TEMPLATE_BYTES,
  SvgRefusedError,
  TemplateTooLargeError,
  adminQuery,
  createTemplate,
  listAllTemplates,
  listShopTemplates,
  listTemplateSales,
  listBottles,
  TemplateNotLinkedError,
  listShopGraphics,
  publishEntry,
  shopSeesGraphics,
  loadTemplates,
  saveFailureText,
  saveOccasion,
  saveTemplate,
  storeTemplate,
  setBottleTemplates,
  templateBytes,
  uploadShopGraphic,
  readDeletionList,
  deleteListedDesigns,
  dropFromDeletionList,
  type AdminBottle,
} from './api';
import { addMessages, createI18n } from '../i18n';
import { adminMessages } from './messages';

addMessages('admin', adminMessages);

type Call = { url: string; init: RequestInit | undefined };

/** The JSON a call sent. */
const sent = (call: Call | undefined) =>
  JSON.parse(typeof call?.init?.body === 'string' ? call.init.body : 'null') as {
    query: string;
    variables: Record<string, unknown>;
  };

/** A fetch that answers each call with the next response, and records the calls. */
function fakeFetch(...responses: unknown[]) {
  const calls: Call[] = [];
  const fetch = (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const next = responses.shift();
    if (next instanceof Error) return Promise.reject(next);
    return Promise.resolve(new Response(JSON.stringify(next), { status: 200 }));
  };
  return { fetch, calls };
}

describe('adminQuery (direct API access to the shop, through App Bridge)', () => {
  it("posts the query to the shop's Admin GraphQL API and returns its data", async () => {
    const { fetch, calls } = fakeFetch({ data: { shop: { name: 'Testshop' } } });
    const data = await adminQuery<{ shop: { name: string } }>('{ shop { name } }', {}, fetch);
    expect(data.shop.name).toBe('Testshop');
    expect(calls[0]?.url).toBe(ADMIN_GRAPHQL_URL);
    expect(ADMIN_GRAPHQL_URL).toBe('shopify:admin/api/graphql.json');
    expect(calls[0]?.init?.method).toBe('POST');
    expect(sent(calls[0])).toEqual({
      query: '{ shop { name } }',
      variables: {},
    });
  });

  it('reports GraphQL errors, for example a missing access scope', async () => {
    const { fetch } = fakeFetch({ errors: [{ message: 'Access denied for metaobjects field.' }] });
    await expect(adminQuery('{ x }', {}, fetch)).rejects.toThrow(AdminApiError);
    const again = fakeFetch({ errors: [{ message: 'Access denied for metaobjects field.' }] });
    await expect(adminQuery('{ x }', {}, again.fetch)).rejects.toThrow(/Access denied/);
  });

  it('reports a failed request (outside the Shopify admin, App Bridge cannot send it)', async () => {
    const { fetch } = fakeFetch(new TypeError('URL scheme "shopify" is not supported.'));
    await expect(adminQuery('{ x }', {}, fetch)).rejects.toThrow(/shopify/);
  });
});

describe("listBottles (the shop's Bottle entries, for the template editor)", () => {
  const definitions = {
    data: {
      metaobjectDefinitions: {
        nodes: [
          { type: 'label_template', name: 'Label template' },
          { type: 'bottle', name: 'Bottle' },
        ],
      },
    },
  };
  const entries = {
    data: {
      metaobjects: {
        nodes: [
          {
            id: 'gid://shopify/Metaobject/1',
            handle: 'schlegel-olive',
            displayName: 'Schlegel olive',
            fields: [
              { key: 'shape', value: 'schlegel-750' },
              { key: 'label_width_mm', value: '90.0' },
              { key: 'label_height_mm', value: '120.0' },
              { key: 'glass_color', value: '#3B4A2F' },
              { key: 'capsule_color', value: '#c9a84c' },
            ],
          },
          {
            id: 'gid://shopify/Metaobject/2',
            handle: 'champagne',
            displayName: 'Champagne',
            fields: [
              { key: 'shape', value: 'champagne-750' },
              { key: 'glass_color', value: 'dark green' },
            ],
          },
        ],
      },
    },
  };

  it('finds the Bottle definition by name and lists its entries with shape, label size and colours', async () => {
    const { fetch, calls } = fakeFetch(definitions, entries);
    const bottles = await listBottles(fetch);
    expect(bottles).toEqual([
      {
        id: 'gid://shopify/Metaobject/1',
        handle: 'schlegel-olive',
        name: 'Schlegel olive',
        shape: 'schlegel-750',
        labelSize: { widthMm: 90, heightMm: 120 },
        templateIds: [],
        collar: false,
        collarHeightMm: null,
        collarTemplateIds: [],
        glassColor: '#3b4a2f',
        capsuleColor: '#c9a84c',
      },
      {
        id: 'gid://shopify/Metaobject/2',
        handle: 'champagne',
        name: 'Champagne',
        shape: 'champagne-750',
        labelSize: null,
        templateIds: [],
        collar: false,
        collarHeightMm: null,
        collarTemplateIds: [],
        // Not a colour (#rrggbb): left out, as the shop's product page does.
        glassColor: null,
        capsuleColor: null,
      },
    ]);
    expect(sent(calls[1]).variables).toEqual({ type: 'bottle' });
  });

  it('reads whether the bottle offers a collar label, its height and its collar templates', async () => {
    const withCollar = {
      data: {
        metaobjects: {
          nodes: [
            {
              id: 'gid://shopify/Metaobject/3',
              handle: 'riesling',
              displayName: 'Riesling',
              fields: [
                { key: 'shape', value: 'schlegel-750' },
                { key: 'collar', value: 'true' },
                { key: 'collar_height', value: '22' },
                { key: 'collar_templates', value: '["gid://shopify/Metaobject/70"]' },
              ],
            },
          ],
        },
      },
    };
    const [bottle] = await listBottles(fakeFetch(definitions, withCollar).fetch);
    expect(bottle).toMatchObject({
      collar: true,
      collarHeightMm: 22,
      collarTemplateIds: ['gid://shopify/Metaobject/70'],
    });
  });

  it('says so when the shop has no Bottle definition', async () => {
    const { fetch } = fakeFetch({ data: { metaobjectDefinitions: { nodes: [] } } });
    await expect(listBottles(fetch)).rejects.toThrow(/Bottle/);
  });
});

describe('the template editor: reading and writing label templates', () => {
  const definitions = {
    data: {
      metaobjectDefinitions: {
        nodes: [
          { type: 'bottle', name: 'Bottle' },
          { type: 'label_template', name: 'Label template' },
        ],
      },
    },
  };
  const design = { format: 'fonsultancy-wine-label', schemaVersion: 2, elements: [] };

  it("reads a bottle's linked templates, with their name and design", async () => {
    const { fetch, calls } = fakeFetch({
      data: {
        nodes: [
          {
            id: 'gid://shopify/Metaobject/10',
            handle: 'gold-classic',
            fields: [
              { key: 'name', value: 'Gold classic' },
              { key: 'design', value: JSON.stringify(design) },
            ],
          },
          null,
        ],
      },
    });
    const templates = await loadTemplates(
      ['gid://shopify/Metaobject/10', 'gid://shopify/Metaobject/99'],
      fetch,
    );
    expect(templates).toEqual([
      { id: 'gid://shopify/Metaobject/10', handle: 'gold-classic', name: 'Gold classic', design },
    ]);
    expect(sent(calls[0]).variables).toEqual({
      ids: ['gid://shopify/Metaobject/10', 'gid://shopify/Metaobject/99'],
    });
  });

  it('reads no templates without any ids, without asking Shopify', async () => {
    const { fetch, calls } = fakeFetch();
    expect(await loadTemplates([], fetch)).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it("lists a bottle's linked template ids from its `templates` field", async () => {
    const { fetch } = fakeFetch(definitions, {
      data: {
        metaobjects: {
          nodes: [
            {
              id: 'gid://shopify/Metaobject/1',
              handle: 'schlegel',
              displayName: 'Schlegel',
              fields: [
                { key: 'shape', value: 'schlegel-750' },
                { key: 'templates', value: '["gid://shopify/Metaobject/10"]' },
              ],
            },
          ],
        },
      },
    });
    const [bottle] = await listBottles(fetch);
    expect(bottle?.templateIds).toEqual(['gid://shopify/Metaobject/10']);
  });

  it("saves a template's name and design", async () => {
    const { fetch, calls } = fakeFetch({
      data: {
        metaobjectUpdate: { metaobject: { id: 'gid://shopify/Metaobject/10' }, userErrors: [] },
      },
    });
    await saveTemplate('gid://shopify/Metaobject/10', 'Gold', design, fetch);
    expect(sent(calls[0]).variables).toEqual({
      id: 'gid://shopify/Metaobject/10',
      metaobject: {
        fields: [
          { key: 'name', value: 'Gold' },
          { key: 'design', value: JSON.stringify(design) },
        ],
      },
    });
  });

  it("reports Shopify's own errors when saving (for example a field that is too long)", async () => {
    const { fetch } = fakeFetch({
      data: {
        metaobjectUpdate: { metaobject: null, userErrors: [{ message: 'Value is too long' }] },
      },
    });
    await expect(
      saveTemplate('gid://shopify/Metaobject/10', 'Gold', design, fetch),
    ).rejects.toThrow(/too long/);
  });

  it('refuses a design larger than a JSON field holds, before sending it', async () => {
    const { fetch, calls } = fakeFetch();
    const big = { ...design, note: 'x'.repeat(MAX_TEMPLATE_BYTES) };
    await expect(saveTemplate('gid://shopify/Metaobject/10', 'Big', big, fetch)).rejects.toThrow(
      TemplateTooLargeError,
    );
    expect(calls).toHaveLength(0);
    expect(templateBytes(design)).toBeLessThan(MAX_TEMPLATE_BYTES);
  });

  it('creates a template and links it to the bottle, after the ones it has', async () => {
    const { fetch, calls } = fakeFetch(
      definitions,
      {
        data: {
          metaobjectCreate: { metaobject: { id: 'gid://shopify/Metaobject/11' }, userErrors: [] },
        },
      },
      {
        data: {
          metaobjectUpdate: { metaobject: { id: 'gid://shopify/Metaobject/1' }, userErrors: [] },
        },
      },
    );
    const id = await createTemplate(
      { id: 'gid://shopify/Metaobject/1', templateIds: ['gid://shopify/Metaobject/10'] },
      'New',
      design,
      fetch,
    );
    expect(id).toBe('gid://shopify/Metaobject/11');
    expect(sent(calls[1]).variables).toEqual({
      metaobject: {
        type: 'label_template',
        fields: [
          { key: 'name', value: 'New' },
          { key: 'design', value: JSON.stringify(design) },
        ],
      },
    });
    expect(sent(calls[2]).variables).toEqual({
      id: 'gid://shopify/Metaobject/1',
      metaobject: {
        fields: [
          {
            key: 'templates',
            value: JSON.stringify(['gid://shopify/Metaobject/10', 'gid://shopify/Metaobject/11']),
          },
        ],
      },
    });
  });

  it('creates a template with an occasion only if one is given (the field is optional)', async () => {
    const done = (name: string) => ({
      data: {
        [name]: { metaobject: { id: 'gid://shopify/Metaobject/11' }, userErrors: [] },
      },
    });
    const { fetch, calls } = fakeFetch(
      definitions,
      done('metaobjectCreate'),
      done('metaobjectUpdate'),
    );
    const bottle = { id: 'gid://shopify/Metaobject/1', templateIds: [] };
    await createTemplate(bottle, 'New', design, fetch, 'label', 'wedding');
    const { metaobject } = sent(calls[1]).variables as { metaobject: { fields: unknown[] } };
    expect(metaobject.fields.at(-1)).toEqual({ key: 'occasion', value: 'wedding' });
  });

  it("saves a template's occasion, and nothing else of it", async () => {
    const { fetch, calls } = fakeFetch({
      data: { metaobjectUpdate: { metaobject: { id: 'x' }, userErrors: [] } },
    });
    await saveOccasion('gid://shopify/Metaobject/10', 'easter', fetch);
    expect(sent(calls[0]).variables).toEqual({
      id: 'gid://shopify/Metaobject/10',
      metaobject: { fields: [{ key: 'occasion', value: 'easter' }] },
    });
  });

  it("reads a template's occasion; an unknown one counts as none", async () => {
    const node = (id: string, occasion: string | null) => ({
      id,
      handle: id,
      fields: [
        { key: 'name', value: id },
        { key: 'occasion', value: occasion },
      ],
    });
    const { fetch } = fakeFetch({
      data: { nodes: [node('a', 'wedding'), node('b', 'Hochzeit'), node('c', null)] },
    });
    const templates = await loadTemplates(['a', 'b', 'c'], fetch);
    expect(templates.map((template) => template.occasion)).toEqual([
      'wedding',
      undefined,
      undefined,
    ]);
  });

  it('unlinks a template from a bottle, without deleting it', async () => {
    const { fetch, calls } = fakeFetch({
      data: {
        metaobjectUpdate: { metaobject: { id: 'gid://shopify/Metaobject/1' }, userErrors: [] },
      },
    });
    await setBottleTemplates('gid://shopify/Metaobject/1', ['gid://shopify/Metaobject/11'], fetch);
    expect(sent(calls[0]).query).toContain('metaobjectUpdate');
    expect(sent(calls[0]).query).not.toContain('metaobjectDelete');
    expect(sent(calls[0]).variables).toEqual({
      id: 'gid://shopify/Metaobject/1',
      metaobject: { fields: [{ key: 'templates', value: '["gid://shopify/Metaobject/11"]' }] },
    });
  });
});

describe("listAllTemplates (the shop's templates, to add one to a bottle)", () => {
  it('lists every Label template entry with its name, design and label size', async () => {
    const design = {
      format: 'fonsultancy-wine-label',
      schemaVersion: 2,
      labelSize: { widthMm: 100, heightMm: 80 },
      elements: [],
    };
    const { fetch, calls } = fakeFetch(
      {
        data: {
          metaobjectDefinitions: { nodes: [{ type: 'label_template', name: 'Label template' }] },
        },
      },
      {
        data: {
          metaobjects: {
            nodes: [
              {
                id: 'gid://shopify/Metaobject/20',
                handle: 'silver',
                displayName: 'Silver',
                fields: [
                  { key: 'name', value: 'Silver' },
                  { key: 'design', value: JSON.stringify(design) },
                ],
              },
            ],
          },
        },
      },
    );
    expect(await listAllTemplates(fetch)).toEqual([
      { id: 'gid://shopify/Metaobject/20', handle: 'silver', name: 'Silver', design },
    ]);
    expect(sent(calls[1]).variables).toEqual({ type: 'label_template' });
  });

  it('reads on until the last page: a shop can have more than the 250 Shopify sends at once', async () => {
    const node = (name: string) => ({
      id: name,
      handle: name,
      fields: [{ key: 'name', value: name }],
    });
    const { fetch, calls } = fakeFetch(
      {
        data: {
          metaobjectDefinitions: { nodes: [{ type: 'label_template', name: 'Label template' }] },
        },
      },
      {
        data: {
          metaobjects: { nodes: [node('b')], pageInfo: { hasNextPage: true, endCursor: 'c1' } },
        },
      },
      {
        data: {
          metaobjects: { nodes: [node('a')], pageInfo: { hasNextPage: false, endCursor: 'c2' } },
        },
      },
    );
    expect((await listAllTemplates(fetch)).map((template) => template.name)).toEqual(['a', 'b']);
    expect(sent(calls[2]).variables).toEqual({ type: 'label_template', after: 'c1' });
    expect(calls).toHaveLength(3);
  });
});

describe('listTemplateSales (the counters the order workflow keeps, for the ranking)', () => {
  it("reads each Label template's times_sold and last_sold", async () => {
    const { fetch, calls } = fakeFetch(
      {
        data: {
          metaobjectDefinitions: { nodes: [{ type: 'label_template', name: 'Label template' }] },
        },
      },
      {
        data: {
          metaobjects: {
            nodes: [
              {
                id: 'gid://shopify/Metaobject/20',
                handle: 'silver',
                name: { value: 'Silver' },
                timesSold: { value: '12' },
                lastSold: { value: '2026-12-08' },
              },
              {
                id: 'gid://shopify/Metaobject/21',
                handle: 'gold',
                name: null,
                timesSold: null,
                lastSold: null,
              },
            ],
          },
        },
      },
    );
    expect(await listTemplateSales(fetch)).toEqual([
      {
        id: 'gid://shopify/Metaobject/20',
        handle: 'silver',
        name: 'Silver',
        timesSold: 12,
        lastSold: '2026-12-08',
      },
      {
        id: 'gid://shopify/Metaobject/21',
        handle: 'gold',
        name: 'gold',
        timesSold: 0,
        lastSold: null,
      },
    ]);
    expect(sent(calls[1]).variables).toEqual({ type: 'label_template' });
    // Only the fields it needs: not the designs (up to 128 kB each).
    expect(sent(calls[1]).query).not.toContain('design');
  });
});

describe('the shop\'s graphics (AGENTS.md, "Shop graphics")', () => {
  const definitions = {
    data: { metaobjectDefinitions: { nodes: [{ type: 'graphic', name: 'Graphic' }] } },
  };

  it('lists the Graphic entries with their name, file and colour mode', async () => {
    const { fetch, calls } = fakeFetch(definitions, {
      data: {
        metaobjects: {
          nodes: [
            {
              id: 'gid://shopify/Metaobject/40',
              handle: 'logo',
              fields: [
                { key: 'name', value: 'Our logo', reference: null },
                {
                  key: 'file',
                  value: 'gid://shopify/GenericFile/5',
                  reference: { url: 'https://cdn.shopify.com/s/files/1/logo.svg?v=1' },
                },
                { key: 'one_colour', value: 'true', reference: null },
              ],
            },
            {
              id: 'gid://shopify/Metaobject/41',
              handle: 'no-file',
              fields: [{ key: 'name', value: 'Without file', reference: null }],
            },
          ],
        },
      },
    });
    expect(await listShopGraphics(fetch)).toEqual([
      {
        id: 'gid://shopify/Metaobject/40',
        handle: 'logo',
        name: 'Our logo',
        url: 'https://cdn.shopify.com/s/files/1/logo.svg?v=1',
        oneColour: true,
        active: true,
      },
    ]);
    expect(sent(calls[1]).variables).toEqual({ type: 'graphic' });
  });

  it('refuses a file that is not a plain drawing, before anything is sent', async () => {
    const { fetch, calls } = fakeFetch();
    const file = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><script/></svg>'],
      'x.svg',
    );
    await expect(
      uploadShopGraphic({ file, name: 'X', oneColour: true }, { fetchFn: fetch }),
    ).rejects.toBeInstanceOf(SvgRefusedError);
    expect(calls).toEqual([]);
  });

  it('uploads through Shopify (staged upload, file, entry) and returns the new graphic', async () => {
    const target = 'https://shopify-staged-uploads.storage.googleapis.com/tmp/1';
    const { fetch, calls } = fakeFetch(
      {
        data: {
          stagedUploadsCreate: {
            stagedTargets: [
              {
                url: target,
                resourceUrl: `${target}/divider.svg`,
                parameters: [{ name: 'key', value: 'tmp/1/divider.svg' }],
              },
            ],
            userErrors: [],
          },
        },
      },
      {},
      {
        data: {
          fileCreate: { files: [{ id: 'gid://shopify/GenericFile/7' }], userErrors: [] },
        },
      },
      { data: { node: { fileStatus: 'PROCESSING', url: null } } },
      {
        data: {
          node: { fileStatus: 'READY', url: 'https://cdn.shopify.com/s/files/1/divider.svg?v=9' },
        },
      },
      definitions,
      {
        data: {
          metaobjectCreate: {
            metaobject: { id: 'gid://shopify/Metaobject/50', handle: 'divider' },
            userErrors: [],
          },
        },
      },
    );
    const svg =
      '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 2"><path d="M0 1H20" stroke="#000"/></svg>';
    const graphic = await uploadShopGraphic(
      { file: new File([svg], 'divider.svg'), name: 'Divider', oneColour: true },
      { fetchFn: fetch, wait: () => Promise.resolve() },
    );
    expect(graphic).toEqual({
      id: 'gid://shopify/Metaobject/50',
      handle: 'divider',
      name: 'Divider',
      url: 'https://cdn.shopify.com/s/files/1/divider.svg?v=9',
      oneColour: true,
      active: true,
    });
    // 1: where to upload, for an SVG of this size.
    expect(sent(calls[0]).variables).toEqual({
      input: [
        {
          filename: 'divider.svg',
          mimeType: 'image/svg+xml',
          resource: 'FILE',
          httpMethod: 'POST',
          fileSize: expect.any(String) as unknown,
        },
      ],
    });
    // 2: the checked file (as checked, header removed) to Shopify's upload target.
    expect(calls[1]?.url).toBe(target);
    expect(calls[1]?.init?.method).toBe('POST');
    const form = calls[1]?.init?.body as FormData;
    expect(form.get('key')).toBe('tmp/1/divider.svg');
    const uploaded = form.get('file') as File;
    expect(await uploaded.text()).toMatch(/^<svg /);
    // 3: the file in the shop's Files; 4-5: waiting until it is ready.
    expect(sent(calls[2]).variables).toEqual({
      files: [{ originalSource: `${target}/divider.svg`, contentType: 'FILE', alt: 'Divider' }],
    });
    // 6-7: the Graphic entry with its name, file and colour mode.
    expect(sent(calls[6]).variables).toEqual({
      metaobject: {
        type: 'graphic',
        fields: [
          { key: 'name', value: 'Divider' },
          { key: 'file', value: 'gid://shopify/GenericFile/7' },
          { key: 'one_colour', value: 'true' },
        ],
      },
    });
  });

  it('says what Shopify refused', async () => {
    const { fetch } = fakeFetch({
      data: {
        stagedUploadsCreate: {
          stagedTargets: [],
          userErrors: [{ field: ['input'], message: 'File size is too large' }],
        },
      },
    });
    const file = new File(
      ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0"/></svg>'],
      'a.svg',
    );
    await expect(
      uploadShopGraphic({ file, name: 'A', oneColour: false }, { fetchFn: fetch }),
    ).rejects.toThrow('File size is too large');
  });
});

describe('entries the shop can see (definitions with an Active/Draft status)', () => {
  const publishable = (type: string, name: string, storefront = 'PUBLIC_READ') => ({
    data: {
      metaobjectDefinitions: {
        nodes: [
          { type, name, access: { storefront }, capabilities: { publishable: { enabled: true } } },
        ],
      },
    },
  });
  const created = {
    data: {
      metaobjectCreate: {
        metaobject: { id: 'gid://shopify/Metaobject/9', handle: 'x' },
        userErrors: [],
      },
    },
  };
  const updated = (id: string) => ({
    data: { metaobjectUpdate: { metaobject: { id }, userErrors: [] } },
  });

  it('a new template is made Active, so the shop shows it (new entries start as Draft)', async () => {
    const { fetch, calls } = fakeFetch(
      publishable('label_template', 'Label template'),
      created,
      updated('gid://shopify/Metaobject/9'),
      updated('gid://shopify/Metaobject/1'),
    );
    await createTemplate({ id: 'gid://shopify/Metaobject/1', templateIds: [] }, 'New', {}, fetch);
    expect(sent(calls[2]).variables).toEqual({
      id: 'gid://shopify/Metaobject/9',
      metaobject: { capabilities: { publishable: { status: 'ACTIVE' } } },
    });
  });

  it('lists a draft graphic as not active', async () => {
    const { fetch } = fakeFetch(publishable('graphic', 'Graphic'), {
      data: {
        metaobjects: {
          nodes: [
            {
              id: 'gid://shopify/Metaobject/40',
              handle: 'logo',
              capabilities: { publishable: { status: 'DRAFT' } },
              fields: [
                { key: 'name', value: 'Logo', reference: null },
                { key: 'file', value: 'f', reference: { url: 'https://cdn.shopify.com/logo.svg' } },
              ],
            },
          ],
        },
      },
    });
    expect((await listShopGraphics(fetch))[0]?.active).toBe(false);
  });

  it('publishes an entry (Active)', async () => {
    const { fetch, calls } = fakeFetch(updated('gid://shopify/Metaobject/40'));
    await publishEntry('gid://shopify/Metaobject/40', fetch);
    expect(sent(calls[0]).variables).toEqual({
      id: 'gid://shopify/Metaobject/40',
      metaobject: { capabilities: { publishable: { status: 'ACTIVE' } } },
    });
  });

  it('knows whether the shop page can read the Graphic entries (storefront access)', async () => {
    expect(await shopSeesGraphics(fakeFetch(publishable('graphic', 'Graphic')).fetch)).toBe(true);
    expect(await shopSeesGraphics(fakeFetch(publishable('graphic', 'Graphic', 'NONE')).fetch)).toBe(
      false,
    );
  });
});

describe('collar templates: the same as label templates, with their own definition and bottle field', () => {
  const definitions = {
    data: {
      metaobjectDefinitions: {
        nodes: [
          {
            type: 'collar_template',
            name: 'Collar template',
            capabilities: { publishable: { enabled: true } },
          },
        ],
      },
    },
  };
  const ok = (name: string, id: string) => ({
    data: { [name]: { metaobject: { id, handle: 'x' }, userErrors: [] } },
  });

  it("creates one, makes it active and links it after the bottle's other collar templates", async () => {
    const { fetch, calls } = fakeFetch(
      definitions,
      ok('metaobjectCreate', 'gid://shopify/Metaobject/71'),
      ok('metaobjectUpdate', 'gid://shopify/Metaobject/71'),
      ok('metaobjectUpdate', 'gid://shopify/Metaobject/3'),
    );
    await createTemplate(
      { id: 'gid://shopify/Metaobject/3', templateIds: ['gid://shopify/Metaobject/70'] },
      'Gold band',
      { format: 'fonsultancy-wine-collar' },
      fetch,
      'collar',
    );
    expect(sent(calls[1]).variables).toMatchObject({ metaobject: { type: 'collar_template' } });
    expect(sent(calls[3]).variables).toEqual({
      id: 'gid://shopify/Metaobject/3',
      metaobject: {
        fields: [
          {
            key: 'collar_templates',
            value: JSON.stringify(['gid://shopify/Metaobject/70', 'gid://shopify/Metaobject/71']),
          },
        ],
      },
    });
  });

  it('says which entry it created when linking it to the bottle fails', async () => {
    const refused = {
      data: {
        metaobjectUpdate: {
          metaobject: null,
          userErrors: [{ message: 'Value require that you select a metaobject.' }],
        },
      },
    };
    const { fetch } = fakeFetch(
      definitions,
      ok('metaobjectCreate', 'gid://shopify/Metaobject/71'),
      ok('metaobjectUpdate', 'gid://shopify/Metaobject/71'),
      refused,
    );
    const created = createTemplate(
      { id: 'gid://shopify/Metaobject/3', templateIds: [] },
      'Gold band',
      { format: 'fonsultancy-wine-collar' },
      fetch,
      'collar',
    );
    await expect(created).rejects.toBeInstanceOf(TemplateNotLinkedError);
    await expect(created).rejects.toMatchObject({
      id: 'gid://shopify/Metaobject/71',
      message: expect.stringContaining('select a metaobject') as unknown,
    });
  });

  it("lists the shop's collar templates", async () => {
    const { fetch, calls } = fakeFetch(definitions, { data: { metaobjects: { nodes: [] } } });
    expect(await listAllTemplates(fetch, 'collar')).toEqual([]);
    expect(sent(calls[1]).variables).toEqual({ type: 'collar_template' });
  });
});

describe('storeTemplate (the editors\' "Save in the shop", for both kinds)', () => {
  const bottle: AdminBottle = {
    id: 'gid://shopify/Metaobject/3',
    handle: 'riesling',
    name: 'Riesling',
    shape: 'schlegel-750',
    labelSize: null,
    templateIds: ['gid://shopify/Metaobject/10'],
    collar: true,
    collarHeightMm: null,
    collarTemplateIds: ['gid://shopify/Metaobject/70'],
    glassColor: null,
    capsuleColor: null,
  };
  const definitions = {
    data: {
      metaobjectDefinitions: { nodes: [{ type: 'collar_template', name: 'Collar template' }] },
    },
  };
  const ok = (name: string, id: string) => ({
    data: { [name]: { metaobject: { id, handle: 'x' }, userErrors: [] } },
  });
  const refused = {
    data: {
      metaobjectUpdate: {
        metaobject: null,
        userErrors: [{ message: 'Value require that you select a metaobject.' }],
      },
    },
  };

  it("a new one: creates it and links it after the bottle's templates of its kind", async () => {
    const { fetch, calls } = fakeFetch(
      definitions,
      ok('metaobjectCreate', 'gid://shopify/Metaobject/71'),
      ok('metaobjectUpdate', bottle.id),
    );
    const stored = await storeTemplate(bottle, 'collar', null, 'Gold band', { a: 1 }, fetch);
    expect(stored).toEqual({
      id: 'gid://shopify/Metaobject/71',
      ids: ['gid://shopify/Metaobject/70', 'gid://shopify/Metaobject/71'],
    });
    expect(sent(calls[2]).variables).toMatchObject({
      metaobject: { fields: [{ key: 'collar_templates' }] },
    });
  });

  it('a saved one: only updates it; the bottle stays as it is', async () => {
    const { fetch, calls } = fakeFetch(ok('metaobjectUpdate', 'gid://shopify/Metaobject/10'));
    const saved = { id: 'gid://shopify/Metaobject/10', linked: true };
    expect(await storeTemplate(bottle, 'label', saved, 'Classic', { a: 1 }, fetch)).toEqual({
      id: 'gid://shopify/Metaobject/10',
      ids: null,
    });
    expect(calls).toHaveLength(1);
  });

  it('one the bottle refused before: updates it, then links it', async () => {
    const { fetch, calls } = fakeFetch(
      ok('metaobjectUpdate', 'gid://shopify/Metaobject/11'),
      ok('metaobjectUpdate', bottle.id),
    );
    const saved = { id: 'gid://shopify/Metaobject/11', linked: false };
    expect(await storeTemplate(bottle, 'label', saved, 'New', { a: 1 }, fetch)).toEqual({
      id: 'gid://shopify/Metaobject/11',
      ids: ['gid://shopify/Metaobject/10', 'gid://shopify/Metaobject/11'],
    });
    expect(sent(calls[1]).variables).toMatchObject({ id: bottle.id });
  });

  it('refused again: says which entry it is about', async () => {
    const { fetch } = fakeFetch(ok('metaobjectUpdate', 'gid://shopify/Metaobject/11'), refused);
    const saved = { id: 'gid://shopify/Metaobject/11', linked: false };
    const stored = storeTemplate(bottle, 'label', saved, 'New', { a: 1 }, fetch);
    await expect(stored).rejects.toBeInstanceOf(TemplateNotLinkedError);
    await expect(stored).rejects.toMatchObject({ id: 'gid://shopify/Metaobject/11' });
  });
});

describe('saveFailureText (what the editors say when saving fails)', () => {
  const { t } = createI18n('en');

  it('a refused link names the bottle field and the definition of its kind', () => {
    const error = new TemplateNotLinkedError('gid://shopify/Metaobject/11', new Error('No.'));
    expect(saveFailureText(t, error, 'collar')).toBe(
      t('admin:notLinked', {
        details: 'No.',
        field: 'collar_templates',
        definition: 'Collar template',
      }),
    );
    expect(saveFailureText(t, error, 'label')).toContain('"templates"');
  });

  it('a template too large says its size and the limit', () => {
    expect(saveFailureText(t, new TemplateTooLargeError(130_500), 'label')).toBe(
      t('admin:tooLarge', { size: 131, max: MAX_TEMPLATE_BYTES / 1000 }),
    );
  });

  it("anything else: Shopify's message", () => {
    expect(saveFailureText(t, new Error('Offline.'), 'label')).toBe(
      t('admin:saveFailed', { details: 'Offline.' }),
    );
  });
});

describe('"Designs to delete" (the list the Flow workflows fill)', () => {
  const ID_A = 'ff02686e-76e2-4a36-886b-4fe49b570bf1';
  const ID_B = 'aa0a2223-4174-41a2-8129-6b243b6f77ac';
  const FILE_A = `order-1022-design-${ID_A}.json`;
  const FILE_B = `order-1020-design-${ID_B}.json`;
  const FILE_C = `order-1030-design-${ID_B}.json`;
  const A = { file: FILE_A, reason: 'removed', date: '2026-12-14' };
  const B = { file: FILE_B, reason: 'older version', date: '2026-12-15' };
  const C = { file: FILE_C, reason: 'removed', date: '2026-12-16' };
  const LIST_ID = 'gid://shopify/Metaobject/90';
  const list = (...entries: unknown[]) => ({
    data: { metaobjectByHandle: { id: LIST_ID, files: { value: JSON.stringify(entries) } } },
  });
  const files = (...nodes: unknown[]) => ({ data: { files: { nodes } } });
  const cdn = (name: string) => `https://cdn.shopify.com/s/files/1/1011/files/${name}?v=1`;

  it('reads the one entry designs-to-delete by its handle', async () => {
    const { fetch, calls } = fakeFetch(list(A, B));
    expect(await readDeletionList(fetch)).toEqual({ id: LIST_ID, entries: [A, B] });
    expect(sent(calls[0]).query).toContain('metaobjectByHandle');
    expect(sent(calls[0]).variables).toEqual({
      handle: { type: 'designs_to_delete', handle: 'designs-to-delete' },
    });
  });

  it('is empty when the workflows have not made the list yet', async () => {
    const { fetch } = fakeFetch({ data: { metaobjectByHandle: null } });
    expect(await readDeletionList(fetch)).toEqual({ id: null, entries: [] });
  });

  it('deletes only the files with exactly the listed names, then takes them off the list', async () => {
    const { fetch, calls } = fakeFetch(
      list(A, B),
      // Shopify's search also finds a name that only starts alike: never deleted.
      files(
        { id: 'gid://shopify/GenericFile/1', url: cdn(FILE_A) },
        { id: 'gid://shopify/GenericFile/2', url: cdn(FILE_A.replace('.json', '_1.json')) },
      ),
      files(),
      { data: { fileDelete: { deletedFileIds: ['gid://shopify/GenericFile/1'], userErrors: [] } } },
      // Read again before writing: Flow added C in the meantime.
      list(A, B, C),
      { data: { metaobjectUpdate: { metaobject: { id: LIST_ID }, userErrors: [] } } },
    );
    expect(await deleteListedDesigns(fetch)).toEqual({ deleted: [FILE_A], notFound: [FILE_B] });
    expect(sent(calls[1]).query).toContain('files(');
    expect(sent(calls[1]).variables).toEqual({ query: `filename:${FILE_A}` });
    expect(sent(calls[2]).variables).toEqual({ query: `filename:${FILE_B}` });
    expect(sent(calls[3]).query).toContain('fileDelete');
    expect(sent(calls[3]).variables).toEqual({ fileIds: ['gid://shopify/GenericFile/1'] });
    // A file not found stays on the list until the shop owner takes it off.
    expect(sent(calls[5]).query).toContain('metaobjectUpdate');
    expect(sent(calls[5]).variables).toEqual({
      id: LIST_ID,
      metaobject: { fields: [{ key: 'files', value: JSON.stringify([B, C]) }] },
    });
    expect(calls).toHaveLength(6);
  });

  it('deletes nothing and writes nothing when no listed file is found', async () => {
    const { fetch, calls } = fakeFetch(list(B), files());
    expect(await deleteListedDesigns(fetch)).toEqual({ deleted: [], notFound: [FILE_B] });
    expect(calls).toHaveLength(2);
  });

  it('leaves the list alone when Shopify refuses to delete, and says why', async () => {
    const { fetch, calls } = fakeFetch(
      list(A),
      files({ id: 'gid://shopify/GenericFile/1', url: cdn(FILE_A) }),
      {
        data: {
          fileDelete: {
            deletedFileIds: null,
            userErrors: [{ message: 'Access denied', code: 'ACCESS_DENIED' }],
          },
        },
      },
    );
    await expect(deleteListedDesigns(fetch)).rejects.toThrow('Access denied');
    expect(calls).toHaveLength(3);
  });

  it('takes names off the list on request, keeping everything else', async () => {
    const { fetch, calls } = fakeFetch(list(A, B, C), {
      data: { metaobjectUpdate: { metaobject: { id: LIST_ID }, userErrors: [] } },
    });
    await dropFromDeletionList([FILE_B], fetch);
    expect(sent(calls[1]).variables).toEqual({
      id: LIST_ID,
      metaobject: { fields: [{ key: 'files', value: JSON.stringify([A, C]) }] },
    });
  });
});

// docs/specs/full-cover-label.md, "In the admin page": full-cover templates are Label template
// entries too, listed in the bottle's own field `full_cover_templates`.
describe('full-cover templates: Label template entries in the bottle field full_cover_templates', () => {
  const bottleDefinitions = {
    data: {
      metaobjectDefinitions: {
        nodes: [{ type: 'bottle', name: 'Bottle' }],
      },
    },
  };
  const bottleWith = (fields: { key: string; value: string }[]) => ({
    data: {
      metaobjects: {
        nodes: [
          {
            id: 'gid://shopify/Metaobject/3',
            handle: 'riesling',
            displayName: 'Riesling',
            fields: [{ key: 'shape', value: 'schlegel-750' }, ...fields],
          },
        ],
      },
    },
  });

  it("reads the bottle's full-cover size and its full-cover templates", async () => {
    const [bottle] = await listBottles(
      fakeFetch(
        bottleDefinitions,
        bottleWith([
          { key: 'full_cover_width_mm', value: '247.0' },
          { key: 'full_cover_height_mm', value: '110' },
          { key: 'full_cover_panel_width_mm', value: '127' },
          { key: 'full_cover_templates', value: '["gid://shopify/Metaobject/80"]' },
        ]),
      ).fetch,
    );
    expect(bottle?.fullCover).toEqual({
      size: { widthMm: 247, heightMm: 110, panelWidthMm: 127 },
      templateIds: ['gid://shopify/Metaobject/80'],
    });
  });

  it('a bottle with part of the size has a full cover without a size (the page says what is missing)', async () => {
    const [bottle] = await listBottles(
      fakeFetch(bottleDefinitions, bottleWith([{ key: 'full_cover_width_mm', value: '247' }]))
        .fetch,
    );
    expect(bottle?.fullCover).toEqual({ size: null, templateIds: [] });
  });

  it('a bottle without any full-cover field has no full cover', async () => {
    const [bottle] = await listBottles(fakeFetch(bottleDefinitions, bottleWith([])).fetch);
    expect(bottle?.fullCover).toBeUndefined();
  });

  const labelDefinition = {
    data: {
      metaobjectDefinitions: {
        nodes: [
          {
            type: 'label_template',
            name: 'Label template',
            capabilities: { publishable: { enabled: true } },
          },
        ],
      },
    },
  };
  const ok = (name: string, id: string) => ({
    data: { [name]: { metaobject: { id, handle: 'x' }, userErrors: [] } },
  });

  it("creates one as a Label template and links it after the bottle's other full-cover templates", async () => {
    const { fetch, calls } = fakeFetch(
      labelDefinition,
      ok('metaobjectCreate', 'gid://shopify/Metaobject/81'),
      ok('metaobjectUpdate', 'gid://shopify/Metaobject/81'),
      ok('metaobjectUpdate', 'gid://shopify/Metaobject/3'),
    );
    await createTemplate(
      { id: 'gid://shopify/Metaobject/3', templateIds: ['gid://shopify/Metaobject/80'] },
      'Green cover',
      { format: 'fonsultancy-wine-label', labelKind: 'fullCover' },
      fetch,
      'fullCover',
    );
    expect(sent(calls[1]).variables).toMatchObject({ metaobject: { type: 'label_template' } });
    expect(sent(calls[3]).variables).toEqual({
      id: 'gid://shopify/Metaobject/3',
      metaobject: {
        fields: [
          {
            key: 'full_cover_templates',
            value: JSON.stringify(['gid://shopify/Metaobject/80', 'gid://shopify/Metaobject/81']),
          },
        ],
      },
    });
  });

  it('lists label templates without the full covers, and full-cover templates without the labels', async () => {
    const entry = (id: string, design: unknown) => ({
      id,
      handle: id,
      displayName: id,
      fields: [
        { key: 'name', value: id },
        { key: 'design', value: JSON.stringify(design) },
      ],
    });
    const entries = {
      data: {
        metaobjects: {
          nodes: [
            entry('label', { format: 'fonsultancy-wine-label', schemaVersion: 11 }),
            entry('cover', {
              format: 'fonsultancy-wine-label',
              schemaVersion: 12,
              labelKind: 'fullCover',
            }),
            entry('broken', 'not a design'),
          ],
        },
      },
    };
    const ids = (templates: { id: string }[]) => templates.map(({ id }) => id);
    expect(
      ids(await listAllTemplates(fakeFetch(labelDefinition, structuredClone(entries)).fetch)),
    ).toEqual(['broken', 'label']);
    expect(
      ids(
        await listAllTemplates(
          fakeFetch(labelDefinition, structuredClone(entries)).fetch,
          'fullCover',
        ),
      ),
    ).toEqual(['cover']);
  });

  it('the gallery reads both kinds with one question to the shop', async () => {
    const entry = (id: string, design: unknown) => ({
      id,
      handle: id,
      fields: [
        { key: 'name', value: id },
        { key: 'design', value: JSON.stringify(design) },
      ],
    });
    const { fetch, calls } = fakeFetch(labelDefinition, {
      data: {
        metaobjects: {
          nodes: [
            entry('label', { format: 'fonsultancy-wine-label' }),
            entry('cover', { format: 'fonsultancy-wine-label', labelKind: 'fullCover' }),
          ],
        },
      },
    });
    const { labels, fullCovers } = await listShopTemplates(fetch);
    expect(labels.map(({ id }) => id)).toEqual(['label']);
    expect(fullCovers.map(({ id }) => id)).toEqual(['cover']);
    expect(calls).toHaveLength(2);
  });
});

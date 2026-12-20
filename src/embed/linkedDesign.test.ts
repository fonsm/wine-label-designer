import { describe, expect, it, vi } from 'vitest';
import { serializeDesign } from '../model/serialize';
import { fullCoverDesign, sampleDesign } from '../model/testing/fixtures';
import { fetchLinkedDesign, findLinkedDesign, linkedDesignId } from './linkedDesign';

const ID = 'fd9edc93-8b9d-441a-b08f-740fa215677b';
const OTHER = 'aa0a2223-4174-41a2-8129-6b243b6f77ac';
const PAGE = 'https://wine-shop.example/products/riesling?design=' + ID;
const CDN_FILE = `https://cdn.shopify.com/s/files/1/1011/5226/0416/files/order-1024-design-${ID}.json?v=1797156684`;

const list = (...entries: unknown[]) => JSON.stringify(entries);

describe('linkedDesignId (the design ID in the page address: "Use this design")', () => {
  it('reads ?design=<ID>', () => {
    expect(linkedDesignId(`?design=${ID}`)).toBe(ID);
    expect(linkedDesignId(`?variant=1&design=${ID}&sso=silent`)).toBe(ID);
  });

  it('is null without one, or for anything that is not a design ID', () => {
    expect(linkedDesignId('')).toBeNull();
    expect(linkedDesignId('?variant=1')).toBeNull();
    expect(linkedDesignId('?design=')).toBeNull();
    expect(linkedDesignId('?design=../../secret')).toBeNull();
    expect(linkedDesignId(`?design=${ID}x`)).toBeNull();
  });
});

describe("findLinkedDesign (only in the signed-in buyer's own list, as the block writes it)", () => {
  it('finds the latest version of the design', () => {
    const json = list(
      { designId: ID, order: '#1020', url: CDN_FILE.replace('1024', '1020') },
      { designId: OTHER, order: '#1021', url: CDN_FILE.replace(ID, OTHER) },
      { designId: ID, order: '#1024', url: CDN_FILE },
    );
    expect(findLinkedDesign(ID, json, PAGE)).toEqual({
      designId: ID,
      order: '#1024',
      url: CDN_FILE,
    });
  });

  it('finds nothing for an ID that is not in the list, or without a list (signed out)', () => {
    expect(
      findLinkedDesign(ID, list({ designId: OTHER, order: '#1', url: CDN_FILE }), PAGE),
    ).toBeNull();
    expect(findLinkedDesign(ID, null, PAGE)).toBeNull();
    expect(findLinkedDesign(ID, 'not json', PAGE)).toBeNull();
    expect(findLinkedDesign(ID, '{}', PAGE)).toBeNull();
    expect(
      findLinkedDesign(null, list({ designId: ID, order: '#1', url: CDN_FILE }), PAGE),
    ).toBeNull();
  });

  it("loads only from Shopify's CDN or the shop's own domain, over https", () => {
    const at = (url: string) =>
      findLinkedDesign(ID, list({ designId: ID, order: '#1', url }), PAGE);
    expect(at('https://evil.example/order-1-design.json')).toBeNull();
    expect(at('http://cdn.shopify.com/s/files/x.json')).toBeNull();
    expect(at('javascript:alert(1)')).toBeNull();
    // Liquid's file_url gives addresses without the scheme; the shop's own files are fine too.
    expect(at('//wine-shop.example/cdn/shop/files/x.json?v=2')?.url).toBe(
      'https://wine-shop.example/cdn/shop/files/x.json?v=2',
    );
    expect(at('/cdn/shop/files/x.json')?.url).toBe(
      'https://wine-shop.example/cdn/shop/files/x.json',
    );
  });

  it("sends nothing along: only Shopify's file version stays in the address", () => {
    const found = findLinkedDesign(
      ID,
      list({ designId: ID, order: '#1', url: 'https://cdn.shopify.com/x.json?v=1&who=me#top' }),
      PAGE,
    );
    expect(found?.url).toBe('https://cdn.shopify.com/x.json');
  });
});

function answer(body: string, init: ResponseInit = {}) {
  return vi.fn<(url: string, options?: RequestInit) => Promise<Response>>(() =>
    Promise.resolve(new Response(body, init)),
  );
}

describe('fetchLinkedDesign (loads the file and checks it like "Open design")', () => {
  const link = { designId: ID, order: '#1024', url: CDN_FILE };

  it('loads the design without credentials', async () => {
    const design = { ...sampleDesign(), designId: ID };
    const fetchFn = answer(serializeDesign(design));
    const result = await fetchLinkedDesign(link, fetchFn);
    expect(result.ok && result.design.designId).toBe(ID);
    expect(fetchFn).toHaveBeenCalledWith(CDN_FILE, { credentials: 'omit', mode: 'cors' });
  });

  it('loads a full cover only for a product that has one: never a label without its panel', async () => {
    const design = { ...fullCoverDesign(), designId: ID };
    const file = serializeDesign(design);
    expect(await fetchLinkedDesign(link, answer(file))).toEqual({ ok: false });
    const both = await fetchLinkedDesign(link, answer(file), ['label', 'fullCover']);
    expect(both.ok && both.design.labelKind).toBe('fullCover');
    const label = serializeDesign({ ...sampleDesign(), designId: ID });
    expect((await fetchLinkedDesign(link, answer(label), ['fullCover'])).ok).toBe(false);
  });

  it('refuses a file of another design', async () => {
    const result = await fetchLinkedDesign(
      link,
      answer(serializeDesign({ ...sampleDesign(), designId: OTHER })),
    );
    expect(result).toEqual({ ok: false });
    const withoutId = { ...sampleDesign() };
    delete withoutId.designId;
    expect(await fetchLinkedDesign(link, answer(serializeDesign(withoutId)))).toEqual({
      ok: false,
    });
  });

  it('refuses a broken file, a failed request and a file that is too large', async () => {
    expect(await fetchLinkedDesign(link, answer('{"format":"x"}'))).toEqual({ ok: false });
    expect(await fetchLinkedDesign(link, answer('not json'))).toEqual({ ok: false });
    expect(await fetchLinkedDesign(link, answer('', { status: 404 }))).toEqual({ ok: false });
    const offline = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    expect(await fetchLinkedDesign(link, offline)).toEqual({ ok: false });
    const huge = answer('{}', { headers: { 'content-length': String(51 * 1024 * 1024) } });
    expect(await fetchLinkedDesign(link, huge)).toEqual({ ok: false });
  });
});

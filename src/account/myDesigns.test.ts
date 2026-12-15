import { describe, expect, it } from 'vitest';
import { designLink, groupDesigns, parseDesignList, removeDesign } from './myDesigns';
import source from './myDesigns.ts?raw';

const A = '845a3aa4-d5a2-403d-949c-2e9d8c228f9a';
const B = 'aa0a2223-4174-41a2-8129-6b243b6f77ac';

const entry = (id: string, order: number, extra: Record<string, unknown> = {}) => ({
  designId: id,
  template: 'elegant',
  product: 'Kolonne Null Riesling',
  productHandle: 'kolonne-null-riesling',
  order: `#${String(order)}`,
  date: `2026-12-${String(order - 1000).padStart(2, '0')}`,
  file: `order-${String(order)}-design-${id}.json`,
  ...extra,
});

describe('parseDesignList (the customer field wine_label.designs, as Flow writes it)', () => {
  it('reads the entries', () => {
    const list = [entry(A, 1018), entry(B, 1020)];
    expect(parseDesignList(JSON.stringify(list))).toEqual([
      {
        designId: A,
        template: 'elegant',
        product: 'Kolonne Null Riesling',
        productHandle: 'kolonne-null-riesling',
        order: '#1018',
        date: '2026-12-18',
        file: `order-1018-design-${A}.json`,
      },
      {
        designId: B,
        template: 'elegant',
        product: 'Kolonne Null Riesling',
        productHandle: 'kolonne-null-riesling',
        order: '#1020',
        date: '2026-12-20',
        file: `order-1020-design-${B}.json`,
      },
    ]);
  });

  it('is empty without a list, or with something that is not a list', () => {
    expect(parseDesignList(null)).toEqual([]);
    expect(parseDesignList('')).toEqual([]);
    expect(parseDesignList('not json')).toEqual([]);
    expect(parseDesignList('{"designId":"x"}')).toEqual([]);
  });

  it('skips entries without a valid design ID', () => {
    const list = [entry('not-an-id', 1018), 'text', null, entry(A, 1019)];
    expect(parseDesignList(JSON.stringify(list)).map((each) => each.designId)).toEqual([A]);
  });

  it('takes an older entry without the product handle (before 2026-12-13)', () => {
    const [only] = parseDesignList(JSON.stringify([entry(A, 1018, { productHandle: undefined })]));
    expect(only?.productHandle).toBeNull();
  });
});

describe('groupDesigns (each design once, its latest version)', () => {
  it('shows each design once, newest first, with how often it was ordered', () => {
    const list = parseDesignList(
      JSON.stringify([entry(B, 1020), entry(A, 1021), entry(B, 1023, { product: 'Château' })]),
    );
    expect(groupDesigns(list)).toEqual([
      expect.objectContaining({ designId: B, count: 2, order: '#1023', product: 'Château' }),
      expect.objectContaining({ designId: A, count: 1, order: '#1021' }),
    ]);
  });

  it('is empty for an empty list', () => {
    expect(groupDesigns([])).toEqual([]);
  });
});

describe('designLink ("Use this design": the product page with only the design ID)', () => {
  const [latest] = groupDesigns(parseDesignList(JSON.stringify([entry(A, 1022)])));

  it("is the shop's product page with ?design=<ID>", () => {
    expect(designLink('https://wine-label-wizard-store.myshopify.com', latest)).toBe(
      `https://wine-label-wizard-store.myshopify.com/products/kolonne-null-riesling?design=${A}`,
    );
    expect(designLink('https://shop.example/', latest)).toBe(
      `https://shop.example/products/kolonne-null-riesling?design=${A}`,
    );
  });

  it("is missing without the shop's https address or the product handle", () => {
    expect(designLink(null, latest)).toBeNull();
    expect(designLink('http://shop.example', latest)).toBeNull();
    expect(designLink('javascript:alert(1)', latest)).toBeNull();
    const [old] = groupDesigns(
      parseDesignList(JSON.stringify([entry(A, 1018, { productHandle: undefined })])),
    );
    expect(designLink('https://shop.example', old)).toBeNull();
  });

  it('encodes the handle', () => {
    const [odd] = groupDesigns(
      parseDesignList(JSON.stringify([entry(A, 1018, { productHandle: 'a/b?c' })])),
    );
    expect(designLink('https://shop.example', odd)).toBe(
      `https://shop.example/products/a%2Fb%3Fc?design=${A}`,
    );
  });
});

describe('removeDesign (what "Remove" writes to both customer fields)', () => {
  it('takes all versions of the design off the list and adds their files to the removed ones', () => {
    const designs = JSON.stringify([entry(B, 1020), entry(A, 1021), entry(B, 1023)]);
    const removed = JSON.stringify([`order-1019-design-${A}.json`]);
    const result = removeDesign(designs, removed, B);
    expect(JSON.parse(result.designs)).toEqual([entry(A, 1021)]);
    expect(JSON.parse(result.removed)).toEqual([
      `order-1019-design-${A}.json`,
      `order-1020-design-${B}.json`,
      `order-1023-design-${B}.json`,
    ]);
  });

  it("keeps other entries exactly as they are, even ones it can't read", () => {
    const odd = { something: 'else' };
    const designs = JSON.stringify([odd, entry(B, 1020), entry(A, 1021)]);
    expect(JSON.parse(removeDesign(designs, null, B).designs)).toEqual([odd, entry(A, 1021)]);
  });

  it('starts the removed list when there is none, and lists a file only once', () => {
    const designs = JSON.stringify([entry(B, 1020)]);
    expect(JSON.parse(removeDesign(designs, null, B).removed)).toEqual([
      `order-1020-design-${B}.json`,
    ]);
    const again = JSON.stringify([`order-1020-design-${B}.json`]);
    expect(JSON.parse(removeDesign(designs, again, B).removed)).toEqual([
      `order-1020-design-${B}.json`,
    ]);
  });

  it('never adds a name that is not a design file', () => {
    const designs = JSON.stringify([entry(B, 1020, { file: '../secret.pdf' })]);
    expect(JSON.parse(removeDesign(designs, null, B).removed)).toEqual([]);
  });

  it('refuses when the list cannot be read, so nothing is lost', () => {
    expect(() => removeDesign('not json', null, B)).toThrow();
    expect(() => removeDesign('{"a":1}', null, B)).toThrow();
  });
});

describe('the module itself', () => {
  it('imports nothing, so the Shopify extension can use it as it is', () => {
    expect(source).not.toMatch(/^\s*import\s/m);
    expect(source).not.toMatch(/\brequire\(/);
  });
});

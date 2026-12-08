import { describe, expect, it } from 'vitest';
import { parseTemplateSales, rankTemplates, type TemplateSales } from './ranking';

const sales = (patch: Partial<TemplateSales>): TemplateSales => ({
  id: 'gid://shopify/Metaobject/1',
  handle: 'classic',
  name: 'Classic',
  timesSold: 0,
  lastSold: null,
  ...patch,
});

describe('parseTemplateSales', () => {
  it('reads the counter fields the order workflow writes (times_sold, last_sold)', () => {
    expect(parseTemplateSales('12', '2026-12-08')).toEqual({
      timesSold: 12,
      lastSold: '2026-12-08',
    });
  });

  it('counts a template the workflow has not touched yet as never sold', () => {
    expect(parseTemplateSales(null, null)).toEqual({ timesSold: 0, lastSold: null });
  });

  it('ignores values that are not a count or a date, instead of showing them', () => {
    expect(parseTemplateSales('-3', 'yesterday')).toEqual({ timesSold: 0, lastSold: null });
    expect(parseTemplateSales('4.5', '2026-13-40')).toEqual({ timesSold: 0, lastSold: null });
  });
});

describe('rankTemplates', () => {
  const bottles = [
    { name: 'Bordeaux', templateIds: ['gid://shopify/Metaobject/1', 'gid://shopify/Metaobject/2'] },
    { name: 'Riesling', templateIds: ['gid://shopify/Metaobject/2'] },
  ];

  it('puts the best-selling templates first, with the bottles that offer them', () => {
    const rows = rankTemplates(
      [
        sales({ id: 'gid://shopify/Metaobject/1', name: 'Classic', timesSold: 3 }),
        sales({ id: 'gid://shopify/Metaobject/2', name: 'Silver', timesSold: 12 }),
        sales({ id: 'gid://shopify/Metaobject/3', name: 'Unused', timesSold: 0 }),
      ],
      bottles,
    );
    expect(rows.map((row) => [row.rank, row.name, row.timesSold, row.bottles])).toEqual([
      [1, 'Silver', 12, ['Bordeaux', 'Riesling']],
      [2, 'Classic', 3, ['Bordeaux']],
      [3, 'Unused', 0, []],
    ]);
  });

  it('with the same count, the one sold most recently first, then by name', () => {
    const rows = rankTemplates(
      [
        sales({ id: 'a', name: 'Beta', timesSold: 5, lastSold: '2026-12-01' }),
        sales({ id: 'b', name: 'Alpha', timesSold: 5, lastSold: '2026-12-01' }),
        sales({ id: 'c', name: 'Gamma', timesSold: 5, lastSold: '2026-12-08' }),
      ],
      [],
    );
    expect(rows.map((row) => row.name)).toEqual(['Gamma', 'Alpha', 'Beta']);
  });
});

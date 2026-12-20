import { describe, expect, it } from 'vitest';
import { moveTemplate } from './order';

describe('moveTemplate (the order buyers see)', () => {
  const shown = ['a', 'b', 'c'];
  it('moves one place, or to the front', () => {
    expect(moveTemplate(shown, shown, 'b', 'left')).toEqual(['b', 'a', 'c']);
    expect(moveTemplate(shown, shown, 'b', 'right')).toEqual(['a', 'c', 'b']);
    expect(moveTemplate(shown, shown, 'c', 'front')).toEqual(['c', 'a', 'b']);
  });

  it('changes nothing at either end, or for a template that is not shown', () => {
    expect(moveTemplate(shown, shown, 'a', 'left')).toBe(shown);
    expect(moveTemplate(shown, shown, 'a', 'front')).toBe(shown);
    expect(moveTemplate(shown, shown, 'c', 'right')).toBe(shown);
    expect(moveTemplate(shown, shown, 'x', 'left')).toBe(shown);
  });

  it('steps over entries the page cannot show (deleted in Shopify), and keeps them', () => {
    expect(moveTemplate(['a', 'gone', 'b'], ['a', 'b'], 'b', 'left')).toEqual(['b', 'gone', 'a']);
  });
});

import { describe, expect, it } from 'vitest';
import { groupToFront, moveTemplate, placeTemplate } from './order';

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

describe('placeTemplate (dragged to a place)', () => {
  const shown = ['a', 'b', 'c', 'd'];
  it('puts a template before another one, or at the end', () => {
    expect(placeTemplate(shown, shown, 'd', 'b')).toEqual(['a', 'd', 'b', 'c']);
    expect(placeTemplate(shown, shown, 'a', 'd')).toEqual(['b', 'c', 'a', 'd']);
    expect(placeTemplate(shown, shown, 'b', null)).toEqual(['a', 'c', 'd', 'b']);
  });

  it('changes nothing where it already is, or for a template that is not shown', () => {
    expect(placeTemplate(shown, shown, 'b', 'c')).toBe(shown);
    expect(placeTemplate(shown, shown, 'b', 'b')).toBe(shown);
    expect(placeTemplate(shown, shown, 'd', null)).toBe(shown);
    expect(placeTemplate(shown, shown, 'x', 'a')).toBe(shown);
    expect(placeTemplate(shown, shown, 'a', 'x')).toBe(shown);
  });

  it('keeps entries the page cannot show in their place', () => {
    expect(placeTemplate(['a', 'gone', 'b', 'c'], ['a', 'b', 'c'], 'c', 'a')).toEqual([
      'c',
      'gone',
      'a',
      'b',
    ]);
  });
});

describe("groupToFront (an occasion's templates first)", () => {
  const shown = ['a', 'b', 'c', 'd'];
  it('moves them to the front; both parts keep their order', () => {
    expect(groupToFront(shown, shown, ['d', 'b'])).toEqual(['b', 'd', 'a', 'c']);
    expect(groupToFront(['a', 'gone', 'b'], ['a', 'b'], ['b'])).toEqual(['b', 'gone', 'a']);
  });

  it('changes nothing if they are first already', () => {
    expect(groupToFront(shown, shown, ['a', 'b'])).toBe(shown);
  });
});

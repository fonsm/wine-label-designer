import { describe, expect, it } from 'vitest';
import { createI18n } from '../i18n';
import { OCCASIONS, occasionsIn, templateOccasion, type Occasion } from './occasions';

describe('templateOccasion', () => {
  it("is the shop's own choice, else the library's for the template it was made from", () => {
    expect(templateOccasion('wedding', 'nussknacker')).toBe('wedding');
    expect(templateOccasion(null, 'nussknacker')).toBe('christmas');
    expect(templateOccasion(undefined, 'my-own')).toBe('more');
  });

  it('takes anything that is no occasion as not chosen', () => {
    for (const value of ['', 'Christmas', 'toString', 3, {}])
      expect(templateOccasion(value, 'nussknacker')).toBe('christmas');
  });
});

describe('occasionsIn', () => {
  const of = (...occasions: (Occasion | undefined)[]) =>
    occasionsIn(occasions.map((occasion) => ({ occasion })));

  it('lists the occasions of these templates once, in the fixed order, "more" last', () => {
    expect(of(undefined, 'more', 'wedding', 'christmas', 'wedding')).toEqual([
      'christmas',
      'wedding',
      'more',
    ]);
  });

  it('has none to choose from with a single occasion, or without templates', () => {
    expect(of(undefined, 'christmas', 'christmas')).toEqual([]);
    expect(of(undefined)).toEqual([]);
  });
});

it('every occasion has a name in German and English, in the shop too', () => {
  for (const language of ['de', 'en'] as const) {
    const { t } = createI18n(language);
    for (const occasion of Object.keys(OCCASIONS))
      expect(t(`templates:occasions.${occasion}`), occasion).not.toContain('occasions.');
  }
});

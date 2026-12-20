import { describe, expect, it } from 'vitest';
import type { LabelOrderConfig } from './config';
import { choiceOf, isPersonalised, variantWithLabel } from './labelVariant';

const config: LabelOrderConfig = {
  optionIndex: 1,
  personalisedValue: 'Personalised label',
  originalValue: 'Original label',
  variants: [
    { id: '101', options: ['0.75 l', 'Original label'] },
    { id: '102', options: ['0.75 l', 'Personalised label'] },
    { id: '201', options: ['1.5 l', 'Original label'] },
    { id: '202', options: ['1.5 l', 'Personalised label'] },
    { id: '301', options: ['3 l', 'Original label'] },
  ],
};

describe('isPersonalised', () => {
  it('is true only for variants with the personalised value', () => {
    expect(isPersonalised(config, '102')).toBe(true);
    expect(isPersonalised(config, '202')).toBe(true);
    expect(isPersonalised(config, '101')).toBe(false);
    expect(isPersonalised(config, '999')).toBe(false);
  });
});

describe('variantWithLabel', () => {
  it('keeps the other options and changes only the label', () => {
    expect(variantWithLabel(config, '201', 'personalised')).toBe('202');
    expect(variantWithLabel(config, '202', 'original')).toBe('201');
    expect(variantWithLabel(config, '102', 'personalised')).toBe('102');
  });

  it('is null when no such variant exists, or the variant is not this product’s', () => {
    expect(variantWithLabel(config, '301', 'personalised')).toBeNull();
    expect(variantWithLabel(config, '999', 'original')).toBeNull();
  });
});

describe('the full cover, a third value of the label option', () => {
  const withFullCover: LabelOrderConfig = {
    ...config,
    fullCoverValue: 'Full cover label',
    variants: [...config.variants, { id: '103', options: ['0.75 l', 'Full cover label'] }],
  };

  it('is a personalised variant too: it needs a saved label', () => {
    expect(isPersonalised(withFullCover, '103')).toBe(true);
    expect(isPersonalised(withFullCover, '101')).toBe(false);
  });

  it('tells which label a variant has', () => {
    expect(choiceOf(withFullCover, '101')).toBe('original');
    expect(choiceOf(withFullCover, '102')).toBe('personalised');
    expect(choiceOf(withFullCover, '103')).toBe('fullCover');
    expect(choiceOf(withFullCover, '999')).toBeNull();
    // Without the setting, the value is no choice of the app's.
    expect(choiceOf(config, '102')).toBe('personalised');
  });

  it('finds the variant with the full cover, and back', () => {
    expect(variantWithLabel(withFullCover, '101', 'fullCover')).toBe('103');
    expect(variantWithLabel(withFullCover, '103', 'original')).toBe('101');
    expect(variantWithLabel(withFullCover, '201', 'fullCover')).toBeNull();
    expect(variantWithLabel(config, '101', 'fullCover')).toBeNull();
  });
});

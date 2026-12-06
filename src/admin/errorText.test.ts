import { describe, expect, it } from 'vitest';
import { errorText } from './errorText';

describe('errorText (a failure as text for the shop owner)', () => {
  it("is an error's message", () => {
    expect(errorText(new Error('Shopify said no.'))).toBe('Shopify said no.');
  });

  it('is anything else as text', () => {
    expect(errorText('offline')).toBe('offline');
    expect(errorText(42)).toBe('42');
  });
});

import { describe, expect, it } from 'vitest';
import { CATEGORIES, candidateSchema } from './candidate';
import { sampleCandidate } from './testing';

describe('candidate metadata', () => {
  it('accepts a complete candidate', () => {
    expect(candidateSchema.safeParse(sampleCandidate()).error?.issues ?? []).toEqual([]);
  });

  it('has the eight library categories from the brief', () => {
    expect(CATEGORIES).toEqual([
      'french-heritage',
      'modern-luxury',
      'botanical-organic',
      'contemporary-art',
      'vineyard-estate',
      'champagne-prestige',
      'scandinavian-minimal',
      'vintage-artisan',
    ]);
  });

  it('requires a title in German and English', () => {
    const result = candidateSchema.safeParse(
      sampleCandidate({ title: { de: 'Nur Deutsch' } as never }),
    );
    expect(result.success).toBe(false);
  });

  it('may have the description and the rationale in German too, both of them', () => {
    const de = { description: 'Ein goldener Rahmen.', rationale: 'Wirkt edel.' };
    expect(candidateSchema.safeParse(sampleCandidate({ de })).success).toBe(true);
    expect(
      candidateSchema.safeParse(sampleCandidate({ de: { description: 'Nur das.' } as never }))
        .success,
    ).toBe(false);
    expect(
      candidateSchema.safeParse(sampleCandidate({ de: { ...de, rationale: ' ' } })).success,
    ).toBe(false);
  });

  it('requires the copy to be marked as placeholder copy', () => {
    const result = candidateSchema.safeParse(sampleCandidate({ placeholderCopy: false as never }));
    expect(result.success).toBe(false);
  });

  it('refuses an unknown text role, category or status', () => {
    expect(
      candidateSchema.safeParse(sampleCandidate({ fields: { a: 'slogan' as never } })).success,
    ).toBe(false);
    expect(candidateSchema.safeParse(sampleCandidate({ category: 'retro' as never })).success).toBe(
      false,
    );
    expect(candidateSchema.safeParse(sampleCandidate({ status: 'live' as never })).success).toBe(
      false,
    );
  });

  it('refuses unknown fields, so a typo is not silently ignored', () => {
    const result = candidateSchema.safeParse({ ...sampleCandidate(), colour: 'gold' });
    expect(result.success).toBe(false);
  });
});

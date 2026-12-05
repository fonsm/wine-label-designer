// The owner's rule for collar texts that do not fit (2026-12-05): the last whole word that fits,
// followed by "…".
import { describe, expect, it } from 'vitest';
import { shortenToFit } from './shortenText';

/** A stand-in measurement: a box that holds this many characters. */
const holds = (characters: number) => (text: string) => text.length <= characters;

describe('shortenToFit', () => {
  it('keeps a text that fits', () => {
    expect(shortenToFit('WEINGUT SONNENHANG', holds(30))).toBe('WEINGUT SONNENHANG');
  });

  it('keeps the words that fit, then "…"', () => {
    expect(shortenToFit('WEINGUT SONNENHANG RHEINHESSEN', holds(20))).toBe('WEINGUT SONNENHANG…');
    expect(shortenToFit('WEINGUT SONNENHANG RHEINHESSEN', holds(12))).toBe('WEINGUT…');
  });

  it('keeps line breaks between the words that fit', () => {
    expect(shortenToFit('Weingut\nSonnenhang Rheinhessen', holds(20))).toBe('Weingut\nSonnenhang…');
  });

  it('a first word that does not fit: that word and "…" (the box cuts it)', () => {
    expect(shortenToFit('RHEINHESSEN', holds(4))).toBe('RHEINHESSEN');
    expect(shortenToFit('RHEINHESSEN WEIN', holds(4))).toBe('RHEINHESSEN…');
  });
});

// The owner's rule for collar texts that do not fit their box (2026-12-05): the last whole word
// that fits, followed by "…". The measuring is the caller's (the renderer uses Konva's own line
// breaking), so this stays the same wherever it is drawn.

const ELLIPSIS = '…';

/**
 * The text as drawn in its box: unchanged if it fits, otherwise its first words (with their line
 * breaks) and "…". A single word is never cut; with more words, at least the first one stays.
 */
export function shortenToFit(text: string, fits: (candidate: string) => boolean): string {
  if (fits(text)) return text;
  // Words and the white space between them, in order: [word, space, word, …].
  const parts = text.trim().split(/(\s+)/);
  const words = Math.ceil(parts.length / 2);
  if (words <= 1) return text;
  for (let count = words - 1; count >= 1; count--) {
    const candidate = parts.slice(0, count * 2 - 1).join('') + ELLIPSIS;
    if (count === 1 || fits(candidate)) return candidate;
  }
  return text;
}

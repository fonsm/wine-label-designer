// What the photo styles remember while a design is open (docs/specs/editor.md, "Photo styles"):
// each photo element's original picture and its styled pictures, as data URLs. Only in memory:
// never saved in the design file or sent with the order.

import type { StyleId } from './catalog';

export type ShownStyle = StyleId | 'original';

interface Entry {
  original: string;
  results: Map<StyleId, string>;
}

export interface StyleMemory {
  /**
   * The picture a style is made from: the photo's original. The shown picture becomes the
   * original if it is not one of this photo's styled pictures (the first style, or a new photo).
   */
  baseFor: (elementId: string, shown: string) => string;
  original: (elementId: string) => string | undefined;
  result: (elementId: string, style: StyleId) => string | undefined;
  rememberResult: (elementId: string, style: StyleId, picture: string) => void;
  /** Which style the shown picture is: one of the styled pictures, or else the original. */
  shownStyle: (elementId: string, shown: string) => ShownStyle;
}

export function createStyleMemory(): StyleMemory {
  const entries = new Map<string, Entry>();
  const styleOf = (entry: Entry | undefined, picture: string): StyleId | undefined => {
    for (const [style, result] of entry?.results ?? []) if (result === picture) return style;
    return undefined;
  };
  return {
    baseFor(elementId, shown) {
      const entry = entries.get(elementId);
      if (entry && (entry.original === shown || styleOf(entry, shown))) return entry.original;
      entries.set(elementId, { original: shown, results: new Map() });
      return shown;
    },
    original: (elementId) => entries.get(elementId)?.original,
    result: (elementId, style) => entries.get(elementId)?.results.get(style),
    rememberResult(elementId, style, picture) {
      entries.get(elementId)?.results.set(style, picture);
    },
    shownStyle: (elementId, shown) => styleOf(entries.get(elementId), shown) ?? 'original',
  };
}

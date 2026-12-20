// What a design is (version 12, docs/specs/full-cover-label.md): the label, or the shopper's part
// of a full cover. Its own small file: the shop's product page needs it without the design format
// (its validation library is too large for that page's first load).

export const LABEL_KINDS = ['label', 'fullCover'] as const;
export type LabelKind = (typeof LABEL_KINDS)[number];

/** The design's kind: a label unless it says otherwise. */
export function labelKindOf(design: { labelKind?: LabelKind | undefined }): LabelKind {
  return design.labelKind ?? 'label';
}

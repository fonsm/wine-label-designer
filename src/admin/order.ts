// The order of a bottle's templates, as buyers see them ("Bottles", docs/specs/admin.md).

export type Move = 'left' | 'right' | 'front';

/**
 * The bottle's list with one template moved among those the page shows. `ids` may have entries
 * the page cannot show (deleted in Shopify): they keep their place. The same list if nothing moves.
 */
export function moveTemplate(
  ids: readonly string[],
  shown: readonly string[],
  id: string,
  move: Move,
): readonly string[] {
  const at = shown.indexOf(id);
  const to = move === 'left' ? at - 1 : move === 'right' ? at + 1 : 0;
  const other = shown[to];
  if (at < 0 || other === undefined || to === at) return ids;
  if (move === 'front') return [id, ...ids.filter((each) => each !== id)];
  return ids.map((each) => (each === id ? other : each === other ? id : each));
}

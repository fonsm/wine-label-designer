// The order of a bottle's templates, as buyers see them ("Bottles", docs/specs/admin.md). `ids` is
// the bottle's whole list, `shown` the entries the page can show: others (deleted in Shopify)
// keep their place. Every function returns the same list if nothing moves.

export type Move = 'left' | 'right' | 'front';

/** The list with its shown entries in this order. */
function arrange(
  ids: readonly string[],
  shown: readonly string[],
  next: readonly string[],
): readonly string[] {
  if (next.every((id, index) => id === shown[index])) return ids;
  const known = new Set(shown);
  const rest = [...next];
  return ids.map((id) => (known.has(id) ? (rest.shift() ?? id) : id));
}

/** A template before another one, or at the end (`before`: null). */
export function placeTemplate(
  ids: readonly string[],
  shown: readonly string[],
  id: string,
  before: string | null,
): readonly string[] {
  if (id === before || !shown.includes(id) || (before !== null && !shown.includes(before)))
    return ids;
  const others = shown.filter((each) => each !== id);
  const at = before === null ? others.length : others.indexOf(before);
  return arrange(ids, shown, [...others.slice(0, at), id, ...others.slice(at)]);
}

/** A template one place further, or first. */
export function moveTemplate(
  ids: readonly string[],
  shown: readonly string[],
  id: string,
  move: Move,
): readonly string[] {
  const at = shown.indexOf(id);
  if (at < 0) return ids;
  if (move === 'right')
    return at === shown.length - 1 ? ids : placeTemplate(ids, shown, id, shown[at + 2] ?? null);
  return placeTemplate(ids, shown, id, shown[move === 'front' ? 0 : Math.max(0, at - 1)] ?? null);
}

/** These templates first; they and the others keep their order among themselves. */
export function groupToFront(
  ids: readonly string[],
  shown: readonly string[],
  group: readonly string[],
): readonly string[] {
  const first = new Set(group);
  return arrange(ids, shown, [
    ...shown.filter((id) => first.has(id)),
    ...shown.filter((id) => !first.has(id)),
  ]);
}

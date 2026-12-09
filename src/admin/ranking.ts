// "Best-selling templates" in the admin page (the owner's plan, 2026-12-08, saved designs step 2):
// the order workflow in Flow counts each Label template's sales in its fields `times_sold`
// (integer) and `last_sold` (date). Here they are read and ranked; nothing else is counted.

/** One Label template entry with its counters. */
export interface TemplateSales {
  id: string;
  handle: string;
  name: string;
  timesSold: number;
  /** ISO date (YYYY-MM-DD), or null if never sold. */
  lastSold: string | null;
}

/** A row of the ranking: the template, its place and the bottles that offer it. */
export interface RankedTemplate extends TemplateSales {
  rank: number;
  bottles: string[];
}

const COUNT = /^\d{1,9}$/;
const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/**
 * The counters as the workflow stored them. Anything that is not a whole count or a date (a field
 * set up or edited by hand wrongly) counts as nothing, so the ranking never shows it.
 */
export function parseTemplateSales(
  timesSold: string | null,
  lastSold: string | null,
): { timesSold: number; lastSold: string | null } {
  return {
    timesSold: timesSold !== null && COUNT.test(timesSold) ? Number(timesSold) : 0,
    lastSold: lastSold !== null && DATE.test(lastSold) ? lastSold : null,
  };
}

/**
 * All templates, best-selling first; with the same count, the one sold most recently, then by
 * name. Templates never sold stay in the list (at the end), so unused ones show up too.
 */
export function rankTemplates(
  sales: readonly TemplateSales[],
  bottles: readonly { name: string; templateIds: readonly string[] }[],
): RankedTemplate[] {
  return [...sales]
    .sort(
      (a, b) =>
        b.timesSold - a.timesSold ||
        (b.lastSold ?? '').localeCompare(a.lastSold ?? '') ||
        a.name.localeCompare(b.name),
    )
    .map((template, index) => ({
      ...template,
      rank: index + 1,
      bottles: bottles
        .filter((bottle) => bottle.templateIds.includes(template.id))
        .map((bottle) => bottle.name),
    }));
}

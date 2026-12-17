// The buyer stress test: wine buyers replace a template's texts with their own, often longer
// ones. Every candidate is also rendered with these long, realistic texts (German, as most
// buyers write; the longest likely case, not an extreme one), and every text must still fit.
import type { Design } from '../model/schema';
import type { Candidate, TextRole } from './candidate';

export const STRESS_TEXTS: Readonly<Record<TextRole, string>> = {
  estate: 'Weingut Hohenberg-Lindenhof',
  name: 'Maximilian & Anna-Katharina',
  wine: 'Grauburgunder Spätlese trocken',
  occasion: 'Zur Goldenen Hochzeit',
  region: 'Rheinhessen · Deutschland',
  vintage: 'Jahrgang 2024',
  date: '24. September 2026',
  message: 'Auf viele weitere gemeinsame Jahre voller Freude und guter Weine!',
  detail: 'Gutsabfüllung · 13,5 % vol · 0,75 l',
};

/** A copy of the design with each text replaced by its role's stress text, if that is longer. */
export function stressDesign(design: Design, candidate: Pick<Candidate, 'fields'>): Design {
  return {
    ...design,
    elements: design.elements.map((element) => {
      if (element.type !== 'text') return element;
      const role = candidate.fields[element.id];
      const long = role ? STRESS_TEXTS[role] : '';
      return long.length > element.text.length ? { ...element, text: long } : element;
    }),
  };
}

/**
 * Length of the line a curved text runs along, for a box `width` wide (same units), the same
 * circle as src/render/curve.ts: up to a half circle the arc spans the box; beyond that the
 * circle is as wide as the box.
 */
export function arcLength(width: number, curveDeg: number): number {
  const angle = (Math.min(Math.abs(curveDeg), 360) * Math.PI) / 180;
  if (angle === 0) return width;
  const radius = angle <= Math.PI ? width / 2 / Math.sin(angle / 2) : width / 2;
  return radius * angle;
}

// Whether every text of a design fits its box, measured with Konva's own line breaking, as the
// label renderer draws it: its height, no word wider than the box, a curved text no longer than
// its arc. Used by the studio's render page (render.ts) and the admin's "Template ideas".
import type { Design } from '../model/schema';
import { elementNode } from '../render/elementNodes';
import { KonvaText } from '../render/konva';
import type { Issue } from './check';
import { arcLength } from './stress';

/** Rounding slack when comparing measured and available sizes, in pixels. */
const SLACK_PX = 0.5;

/** Texts that do not fit their box in this design (`label` names the variant in messages). */
export function fitIssues(design: Design, pxPerMm: number, label: string): Issue[] {
  const issues: Issue[] = [];
  for (const element of design.elements) {
    if (element.type !== 'text') continue;
    const drawn = elementNode(element, design, pxPerMm, () => null);
    // A text with effects is measured by its letters: the effects do not take room in its box.
    const node = drawn?.kind === 'effectText' ? drawn.text : drawn;
    if (!node) continue;
    const width = element.width * pxPerMm;
    const height = element.height * pxPerMm;
    if (node.kind === 'textPath') {
      const { fontFamily, fontSize, fontStyle, letterSpacing, text } = node.config;
      const line = new KonvaText({
        fontFamily,
        fontSize,
        fontStyle,
        letterSpacing,
        text,
        wrap: 'none',
      });
      const length = arcLength(width, element.style.curveDeg);
      if (line.width() > length + SLACK_PX) {
        issues.push({
          code: 'text-fit',
          message: `${label} ${element.id}: curved text needs ${String(Math.round(line.width()))} px, its arc is ${String(Math.round(length))} px`,
        });
      }
      line.destroy();
      continue;
    }
    if (node.kind !== 'text') continue;
    const measure = new KonvaText({ ...node.config, height: undefined });
    if (measure.height() > height + SLACK_PX) {
      issues.push({
        code: 'text-fit',
        message: `${label} ${element.id}: text needs ${String(Math.round(measure.height()))} px height, its box has ${String(Math.round(height))} px`,
      });
    }
    for (const word of element.text.split(/\s+/).filter(Boolean)) {
      measure.setAttrs({ text: word, width: undefined, wrap: 'none' });
      if (measure.width() > width + SLACK_PX) {
        issues.push({
          code: 'text-fit',
          message: `${label} ${element.id}: "${word}" is wider than its box`,
        });
      }
    }
    measure.destroy();
  }
  return issues;
}

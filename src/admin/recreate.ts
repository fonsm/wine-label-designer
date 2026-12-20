// "Recreate" (docs/specs/admin.md, "Recreate for another bottle"): a template laid out again for a
// bottle with another label height, in the browser (src/studio/resize.ts, as the app's library),
// and what the shop owner should look at before saving it.
import type { Design } from '../model/schema';
import type { LabelSize } from '../print/geometry';
import { prepareDesign } from '../render/renderLabel';
import { renderSizePx } from '../render/resolution';
import { elementIssues, type Issue } from '../studio/check';
import { fitIssues } from '../studio/fit';
import { resizeHeight } from '../studio/resize';

/** The size texts are measured at: enough for their line breaks. */
const MEASURE_PX = 900;

export function recreated(source: Design, bottle: { shape: string; labelSize: LabelSize }): Design {
  return { ...resizeHeight(source, bottle.labelSize.heightMm), bottleId: bottle.shape };
}

/** A problem by its kind and element: messages start with the element's id. */
const problem = ({ code, message }: Issue) => `${code}|${message.split(':')[0]?.trim() ?? ''}`;
const added = (before: readonly Issue[], after: readonly Issue[]) => {
  const known = new Set(before.map(problem));
  return after.filter((issue) => !known.has(problem(issue)));
};

/** What the new layout breaks; what the original had already is the shop owner's choice. */
export const newIssues = (source: Design, next: Design): Issue[] =>
  added(elementIssues(source), elementIssues(next));

/** Like newIssues, with the texts that no longer fit their box (measured with the real fonts). */
export async function checkRecreated(source: Design, next: Design): Promise<Issue[]> {
  await prepareDesign(source);
  await prepareDesign(next);
  const fit = (design: Design) =>
    fitIssues(design, renderSizePx(design.labelSize, MEASURE_PX).pxPerMm, '');
  return [...newIssues(source, next), ...added(fit(source), fit(next))];
}

/**
 * How much lower (negative) or higher the most changed picture is against its width, in percent:
 * pictures that run from edge to edge are stretched, so round things in them become oval.
 */
export function pictureChange(source: Design, next: Design): number {
  const shape = new Map(
    source.elements.map((element) => [element.id, element.height / element.width]),
  );
  return next.elements
    .filter((element) => element.type === 'graphic' || element.type === 'image')
    .map((element) => {
      const before = shape.get(element.id);
      return before === undefined ? 0 : (element.height / element.width / before - 1) * 100;
    })
    .reduce((most, change) => (Math.abs(change) > Math.abs(most) ? Math.round(change) : most), 0);
}

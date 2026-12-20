// Checks and draws one template idea in the browser, like the label studio does
// (scripts/studio-render.mjs): the hard checks (src/studio/check.ts) at the idea's label size, and
// whether every text fits its box as designed and with long buyer texts (src/studio/stress.ts,
// src/studio/fit.ts), drawn with the app's own label renderer. Nothing is sent anywhere. The
// shop's entries can be changed in Shopify's admin, so an idea is checked here again before it can
// be approved, whatever Claude Code found.
import type { Design } from '../model/schema';
import type { LabelSize } from '../print/geometry';
import { LabelRenderer, prepareDesign } from '../render/renderLabel';
import { renderSizePx } from '../render/resolution';
import { checkCandidate, type Issue } from '../studio/check';
import { fitIssues } from '../studio/fit';
import { stressDesign } from '../studio/stress';
import { TEMPLATES } from '../templates/catalog';
import { LIBRARY } from '../templates/library';
import type { TemplateIdea } from './templateIdeas';

/** Longer side of an idea's previews, in pixels. */
export const IDEA_PREVIEW_PX = 900;

export interface IdeaCheckResult {
  /** PNG data URLs. */
  preview: string;
  stressPreview: string;
  /** Empty when every check passed. */
  issues: Issue[];
}

/**
 * Checks an idea against the built-in templates, the shop's templates and the other ideas (no
 * near copies of them). Pictures are refused: an idea has no licence record for them (AGENTS.md,
 * "Fonts and assets"). `labelSize`: the size it must have (the label studio's shop mode passes its
 * request's); by default its own, since the page offers it only to bottles of exactly that size.
 */
export async function checkIdea(
  idea: Pick<TemplateIdea, 'design' | 'details'>,
  others: readonly { id: string; design: Design }[],
  labelSize: LabelSize = idea.design.labelSize,
): Promise<IdeaCheckResult> {
  const { design, details } = idea;
  const candidate = { ...details, status: 'pending_review' as const };
  const issues = checkCandidate(
    design,
    candidate,
    [...[...TEMPLATES, ...LIBRARY].map(({ id, design: own }) => ({ id, design: own })), ...others],
    { labelSize },
  );
  const stressed = stressDesign(design, details);
  await prepareDesign(design);
  await prepareDesign(stressed);
  const { pxPerMm } = renderSizePx(design.labelSize, IDEA_PREVIEW_PX);
  issues.push(
    ...fitIssues(design, pxPerMm, 'As designed:'),
    ...fitIssues(stressed, pxPerMm, 'Buyer texts:'),
  );
  const renderer = new LabelRenderer();
  try {
    return {
      preview: renderer.draw(design, IDEA_PREVIEW_PX).toDataURL('image/png'),
      stressPreview: renderer.draw(stressed, IDEA_PREVIEW_PX).toDataURL('image/png'),
      issues,
    };
  } finally {
    renderer.dispose();
  }
}

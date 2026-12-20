// What the "Template ideas" page shows and offers (docs/specs/admin.md, "Template ideas"): which
// bottles an idea can be added to (only those of exactly its label size), a request's ideas, and
// the idea's title in the page's language. Pure functions.
import type { Design } from '../model/schema';
import type { LabelSize } from '../print/geometry';
import type { AdminBottle } from './api';
import { waitsForClaude } from './ideaChat';
import {
  ideaFamilies,
  sameLabelSize,
  type IdeaDetails,
  type TemplateIdea,
  type TemplateRequest,
} from './templateIdeas';

export interface BottleChoice {
  bottle: AdminBottle;
  /** One of the request's bottles (ticked at first). */
  requested: boolean;
}

/**
 * The bottles an idea can be added to: those whose label size is exactly the idea's, the
 * request's own first. `resized`: requested bottles whose label size changed since (or was
 * removed), so the idea no longer fits them.
 */
export function ideaBottles(
  idea: TemplateIdea,
  request: TemplateRequest | undefined,
  bottles: readonly AdminBottle[],
): { fitting: BottleChoice[]; resized: AdminBottle[] } {
  const size = idea.design.labelSize;
  const requested = new Set(request?.bottleIds ?? []);
  const fits = (bottle: AdminBottle) => sameLabelSize(size, bottle.labelSize);
  return {
    fitting: [
      ...bottles
        .filter((bottle) => requested.has(bottle.id) && fits(bottle))
        .map((bottle) => ({ bottle, requested: true })),
      ...bottles
        .filter((bottle) => !requested.has(bottle.id) && fits(bottle))
        .map((bottle) => ({ bottle, requested: false })),
    ],
    resized: bottles.filter((bottle) => requested.has(bottle.id) && !fits(bottle)),
  };
}

/**
 * The bottles an approved idea can be recreated for: those with another label size (a bottle of
 * its own size can use its template as it is), and those without one, which must get a size
 * first. `asked`: this idea was asked for on that bottle before.
 */
export function recreateBottles(
  idea: TemplateIdea,
  requests: readonly TemplateRequest[],
  bottles: readonly AdminBottle[],
): { bottle: AdminBottle; asked: boolean }[] {
  const asked = new Set(
    requests
      .filter((request) => request.sourceIdeaId === idea.id)
      .flatMap((request) => request.bottleIds),
  );
  return bottles
    .filter((bottle) => !sameLabelSize(idea.design.labelSize, bottle.labelSize))
    .map((bottle) => ({ bottle, asked: asked.has(bottle.id) }));
}

/**
 * The designs an idea must not copy, besides the built-in templates: the shop's templates and the
 * other ideas, but not its own family (the same design at other label sizes) or their templates.
 */
export function similarityOthers(
  idea: TemplateIdea,
  requests: readonly TemplateRequest[],
  ideas: readonly TemplateIdea[],
  templates: readonly { id: string; handle: string; design: Design }[],
): { id: string; design: Design }[] {
  const families = ideaFamilies(requests, ideas);
  const family = families.get(idea.id);
  const related = ideas.filter((other) => families.get(other.id) === family);
  const own = new Set(related.map((other) => other.templateId));
  return [
    ...templates
      .filter((template) => !own.has(template.id))
      .map(({ handle, design }) => ({ id: handle, design })),
    ...ideas
      .filter((other) => !related.includes(other))
      .map((other) => ({ id: other.details.id, design: other.design })),
  ];
}

/** The idea's title in the page's language: German for German, English otherwise. */
export function ideaTitle(details: IdeaDetails, language: string): string {
  return language.toLowerCase().startsWith('de') ? details.title.de : details.title.en;
}

/** A request's ideas, by name, the newest version of each first. */
export function requestIdeas(
  request: TemplateRequest,
  ideas: readonly TemplateIdea[],
): TemplateIdea[] {
  return ideas
    .filter((idea) => idea.requestId === request.id)
    .sort(
      (a, b) => a.details.id.localeCompare(b.details.id) || b.details.version - a.details.version,
    );
}

/** The parts of the "Ideas" tab, in order. */
export const REQUEST_GROUPS = ['waiting', 'working', 'decided'] as const;
export type RequestGroup = (typeof REQUEST_GROUPS)[number];

/** Whether a request waits for the shop owner, for Claude, or for nobody. */
export function requestGroup(
  request: TemplateRequest,
  ideas: readonly TemplateIdea[],
): RequestGroup {
  const own = ideas.filter((idea) => idea.requestId === request.id);
  if (waitingIdeas(own) > 0) return 'waiting';
  return waitsForClaude([request], own) ? 'working' : 'decided';
}

/** How many ideas wait for the shop owner's review. */
export function waitingIdeas(ideas: readonly TemplateIdea[]): number {
  return ideas.filter((idea) => idea.status === 'pending_review').length;
}

/** The requests for this bottle, or all of them without one. */
export function requestsForBottle(
  requests: readonly TemplateRequest[],
  bottleId: string | null,
): TemplateRequest[] {
  return bottleId === null
    ? [...requests]
    : requests.filter((request) => request.bottleIds.includes(bottleId));
}

/** A label size as the admin writes it, in millimetres. */
export function sizeText(size: LabelSize): string {
  return `${String(size.widthMm)} × ${String(size.heightMm)} mm`;
}

const ISSUE_KEYS: Record<string, string> = {
  schema: 'admin:ideaIssueSchema',
  'label-size': 'admin:ideaIssueLabelSize',
  'template-id': 'admin:ideaIssueTemplateId',
  image: 'admin:ideaIssueImage',
  graphic: 'admin:ideaIssueGraphic',
  bounds: 'admin:ideaIssueBounds',
  font: 'admin:ideaIssueFont',
  'font-size': 'admin:ideaIssueFontSize',
  'empty-text': 'admin:ideaIssueEmptyText',
  contrast: 'admin:ideaIssueContrast',
  fields: 'admin:ideaIssueFields',
  hierarchy: 'admin:ideaIssueHierarchy',
  'near-duplicate': 'admin:ideaIssueNearDuplicate',
  'text-fit': 'admin:ideaIssueTextFit',
};

/** The message key that names a check's problem (src/studio/check.ts, fit.ts) in plain words. */
export function issueLabelKey(code: string): string {
  return ISSUE_KEYS[code] ?? 'admin:ideaIssueOther';
}

/** A day as the shop stores dates (YYYY-MM-DD), in local time. */
export function localDate(date: Date = new Date()): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${String(date.getFullYear())}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

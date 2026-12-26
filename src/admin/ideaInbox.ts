// The "Drafts" tab as an inbox (the project owner, 2026-12-26; docs/specs/admin.md, "Drafts from
// Claude"): what waits for the shop owner first, what Claude is doing, and what was decided; each
// request's steps; whether the owner's Mac is looking. Pure functions.
import type { LabelSize } from '../print/geometry';
import type { AdminBottle } from './api';
import { awaitsAnswer } from './ideaChat';
import {
  sameLabelSize,
  sizeGroups,
  type IdeaDetails,
  type TemplateIdea,
  type TemplateRequest,
} from './templateIdeas';

/** The page's language (src/admin/main.tsx sets it). */
export const pageLanguage = () => document.documentElement.lang || 'en';

/** Something on its way from Claude. */
export type ClaudeTask =
  | { kind: 'request'; request: TemplateRequest }
  | { kind: 'revision'; idea: TemplateIdea }
  | { kind: 'question'; idea: TemplateIdea };

export interface InboxSections {
  /** The newest version of each design that waits for the shop owner. */
  toReview: TemplateIdea[];
  withClaude: ClaudeTask[];
  /** The newest approved version of each design: its label is in the shop. */
  approved: TemplateIdea[];
  /** Designs whose newest version was rejected. */
  rejected: TemplateIdea[];
}

/** A design: one idea in all its versions, for one request. */
const sameDesign = (a: TemplateIdea, b: TemplateIdea) =>
  a.requestId === b.requestId && a.details.id === b.details.id;

/** Each design's versions, newest first, in the order the designs first appear. */
function designs(ideas: readonly TemplateIdea[]): TemplateIdea[][] {
  const groups: TemplateIdea[][] = [];
  for (const idea of ideas) {
    const group = groups.find((each) => each[0] && sameDesign(each[0], idea));
    if (group) group.push(idea);
    else groups.push([idea]);
  }
  return groups.map((group) => group.sort((a, b) => b.details.version - a.details.version));
}

export function inboxSections(
  requests: readonly TemplateRequest[],
  ideas: readonly TemplateIdea[],
): InboxSections {
  const sections: InboxSections = { toReview: [], withClaude: [], approved: [], rejected: [] };
  for (const request of requests) {
    if (request.status !== 'done') sections.withClaude.push({ kind: 'request', request });
  }
  const questions: ClaudeTask[] = [];
  for (const [newest, ...older] of designs(ideas)) {
    if (!newest) continue;
    if (newest.status === 'pending_review') sections.toReview.push(newest);
    if (newest.status === 'revision_requested')
      sections.withClaude.push({ kind: 'revision', idea: newest });
    if (newest.status === 'rejected') sections.rejected.push(newest);
    const approved = [newest, ...older].find((each) => each.status === 'approved');
    if (approved && newest.status !== 'pending_review' && newest.status !== 'revision_requested')
      sections.approved.push(approved);
    if (awaitsAnswer(newest)) questions.push({ kind: 'question', idea: newest });
  }
  sections.withClaude.push(...questions);
  return sections;
}

export interface RequestProgress {
  step: 'sent' | 'working' | 'ready';
  /** Designs made for it (each once, whatever its versions). */
  drafts: number;
  /** Label sizes among its bottles that got no draft. */
  missing: LabelSize[];
}

export function requestProgress(
  request: TemplateRequest,
  ideas: readonly TemplateIdea[],
  bottles: readonly AdminBottle[],
): RequestProgress {
  const own = designs(ideas.filter((idea) => idea.requestId === request.id)).flatMap(
    (group) => group[0] ?? [],
  );
  const chosen = bottles.filter((bottle) => request.bottleIds.includes(bottle.id));
  const missing = sizeGroups(chosen)
    .groups.map((group) => group.labelSize)
    .filter((size) => !own.some((idea) => sameLabelSize(size, idea.design.labelSize)));
  const step =
    request.status === 'open' ? 'sent' : request.status === 'working' ? 'working' : 'ready';
  return { step, drafts: own.length, missing: step === 'ready' ? missing : [] };
}

/** The newest time the shop owner's Mac wrote that it looked, or null. */
export function lastChecked(requests: readonly TemplateRequest[]): string | null {
  const times = requests.flatMap((request) => request.checkedAt ?? []);
  return times.length === 0
    ? null
    : times.reduce((a, b) => (Date.parse(a) >= Date.parse(b) ? a : b));
}

/** Within this, the Mac counts as looking (it looks every minute; assumption). */
export const RECENT_CHECK_MS = 10 * 60 * 1000;

export function macState(checkedAt: string | null, now: number): 'recent' | 'away' | 'unknown' {
  if (checkedAt === null) return 'unknown';
  return now - Date.parse(checkedAt) <= RECENT_CHECK_MS ? 'recent' : 'away';
}

/** The description and the reasons in the page's language, if Claude wrote them in it. */
export function ideaTexts(
  details: IdeaDetails,
  language: string,
): { description: string; rationale: string } {
  const german = language.toLowerCase().startsWith('de') ? details.de : undefined;
  return german ?? { description: details.description, rationale: details.rationale };
}

/** The earlier versions of a design, newest first. */
export function earlierVersions(
  idea: TemplateIdea,
  ideas: readonly TemplateIdea[],
): TemplateIdea[] {
  return ideas
    .filter((each) => sameDesign(each, idea) && each.details.version < idea.details.version)
    .sort((a, b) => b.details.version - a.details.version);
}

/** How many label sizes these bottles have: each gets its own drafts. */
export function sizeCount(bottles: readonly AdminBottle[]): number {
  return sizeGroups(bottles).groups.length;
}

// The label studio's shop mode (the owner's plan of 2026-12-17; docs/specs/design-studio.md,
// "Shop mode"): what Claude Code reads from the shop before it designs (the "inbox": open
// requests with their bottles by label size, the revisions asked for, every earlier idea with
// the shop owner's decision, the shop's templates with their sales), and which checked ideas it
// may send back. Pure functions; scripts/studio-shop.mjs reads and writes the shop and the files.
import type { AdminBottle, AdminTemplate } from '../admin/api';
import {
  awaitsAnswer,
  conversation,
  isNewestVersion,
  unanswered,
  type ChatEntry,
} from '../admin/ideaChat';
import { sizeText } from '../admin/ideaReview';
import type { TemplateSales } from '../admin/ranking';
import {
  ideaDetailsOf,
  ideaFamilies,
  sameLabelSize,
  sizeGroups,
  type IdeaDetails,
  type IdeaStatus,
  type Refused,
  type TemplateIdea,
  type TemplateRequest,
} from '../admin/templateIdeas';
import type { Design } from '../model/schema';
import { parseDesignJson } from '../model/serialize';
import type { LabelSize } from '../print/geometry';
import { z } from 'zod';
import { candidateSchema, type Candidate } from './candidate';

/** The work files of the shop mode: local only, never in the repository (.gitignore). */
export const SHOP_DIR = 'design-studio/shop';
export const INBOX_FILE = `${SHOP_DIR}/inbox.json`;
/** Ideas: `<SHOP_DIR>/ideas/<request handle>/<idea id>/v<n>/` with design.json, candidate.json. */
export const SHOP_IDEAS_DIR = `${SHOP_DIR}/ideas`;

/** A requested bottle: its built-in shape and its colours (#rrggbb, or null). */
export interface InboxBottle {
  id: string;
  name: string;
  shape: string;
  glassColor: string | null;
  capsuleColor: string | null;
}

/** A request's handle names its folder: only letters, digits, "-" and "_". */
const SAFE_HANDLE = /^[a-z0-9][a-z0-9_-]*$/i;

export interface InboxRequest {
  id: string;
  handle: string;
  brief: string;
  /** Ideas wanted for each label size. */
  ideaCount: number;
  status: TemplateRequest['status'];
  requestedAt: string;
  /** The requested bottles by label size: each size gets its own ideas. */
  sizes: { labelSize: LabelSize; bottles: InboxBottle[] }[];
  /** Requested bottles without a label size: they get no ideas. */
  withoutSize: string[];
  /** The approved idea to recreate at these sizes: the same design, laid out again. */
  recreates?: Pick<InboxIdea, 'entryId' | 'id' | 'version' | 'title' | 'labelSize' | 'design'> & {
    family: string;
  };
}

export interface InboxIdea {
  entryId: string;
  requestId: string;
  requestHandle: string | null;
  id: string;
  version: number;
  title: IdeaDetails['title'];
  category: IdeaDetails['category'];
  description: string;
  status: IdeaStatus;
  comment: string | null;
  decidedAt: string | null;
  labelSize: LabelSize;
  design: Design;
  /** The same design at other label sizes shares a family (`ideaFamilies`). */
  family?: string;
  /** The handle of the Label template made from it, once approved. */
  templateHandle?: string;
  /** What the shop owner and Claude said about it, also about earlier versions. */
  conversation?: ChatEntry[];
}

export interface InboxTemplate {
  handle: string;
  name: string;
  labelSize: LabelSize | null;
  timesSold: number;
  lastSold: string | null;
  /** The bottles that offer it. */
  bottles: string[];
  /** The stored design, or null if it is broken. */
  design: Design | null;
}

export interface Inbox {
  pulledAt: string;
  /** Open requests, and finished ones with a revision still to make. */
  requests: InboxRequest[];
  /** Entry ids of the ideas whose revision is still to make (the newest version of each). */
  revisions: string[];
  /** The revisions already there at the last `pull`: not new any more (`newWork`). */
  takenRevisions?: string[];
  ideas: InboxIdea[];
  templates: InboxTemplate[];
  broken: { id: string; reason: string }[];
}

/** The ideas whose revision was asked for and not yet made (no newer version for the request). */
function revisionsToMake(ideas: readonly TemplateIdea[]): TemplateIdea[] {
  return ideas.filter(
    (idea) =>
      idea.status === 'revision_requested' &&
      !ideas.some(
        (other) =>
          other.requestId === idea.requestId &&
          other.details.id === idea.details.id &&
          other.details.version > idea.details.version,
      ),
  );
}

export function buildInbox({
  pulledAt,
  requests,
  ideas,
  broken,
  bottles,
  templates,
  sales,
}: {
  pulledAt: string;
  requests: readonly TemplateRequest[];
  ideas: readonly TemplateIdea[];
  broken: readonly Refused[];
  bottles: readonly AdminBottle[];
  templates: readonly AdminTemplate[];
  sales: readonly TemplateSales[];
}): Inbox {
  const revisions = revisionsToMake(ideas);
  const handles = new Map(requests.map((request) => [request.id, request.handle]));
  const families = ideaFamilies(requests, ideas);
  const source = (request: TemplateRequest) =>
    ideas.find((idea) => idea.id === request.sourceIdeaId);
  const unsafe = requests.filter((request) => !SAFE_HANDLE.test(request.handle));
  const toDo = requests.filter(
    (request) =>
      SAFE_HANDLE.test(request.handle) &&
      (request.status !== 'done' || revisions.some((idea) => idea.requestId === request.id)),
  );
  // The idea to recreate was deleted: nothing to work from.
  const noSource = toDo.filter((request) => request.sourceIdeaId && !source(request));
  const wanted = toDo.filter((request) => !noSource.includes(request));
  return {
    pulledAt,
    requests: wanted.map((request) => {
      const requested = request.bottleIds.flatMap((id) => {
        const bottle = bottles.find((each) => each.id === id);
        return bottle ? [bottle] : [];
      });
      const { groups, withoutSize } = sizeGroups(requested);
      const recreated = source(request);
      return {
        id: request.id,
        handle: request.handle,
        brief: request.brief,
        ideaCount: request.ideaCount,
        status: request.status,
        requestedAt: request.requestedAt,
        sizes: groups.map((group) => ({
          labelSize: group.labelSize,
          bottles: group.bottles.map(({ id, name, shape, glassColor, capsuleColor }) => ({
            id,
            name,
            shape,
            glassColor,
            capsuleColor,
          })),
        })),
        withoutSize: withoutSize.map((bottle) => bottle.name),
        ...(recreated
          ? {
              recreates: {
                entryId: recreated.id,
                id: recreated.details.id,
                version: recreated.details.version,
                title: recreated.details.title,
                labelSize: recreated.design.labelSize,
                design: recreated.design,
                family: families.get(recreated.id) ?? recreated.details.id,
              },
            }
          : {}),
      };
    }),
    revisions: revisions.map((idea) => idea.id),
    ideas: ideas.map((idea) => ({
      entryId: idea.id,
      requestId: idea.requestId,
      requestHandle: handles.get(idea.requestId) ?? null,
      id: idea.details.id,
      version: idea.details.version,
      title: idea.details.title,
      category: idea.details.category,
      description: idea.details.description,
      status: idea.status,
      comment: idea.comment,
      decidedAt: idea.decidedAt,
      labelSize: idea.design.labelSize,
      design: idea.design,
      family: families.get(idea.id),
      templateHandle: templates.find((template) => template.id === idea.templateId)?.handle,
      conversation: conversation(idea, ideas),
    })),
    templates: templates.map((template) => {
      const loaded = parseDesignJson(JSON.stringify(template.design));
      const design = loaded.ok ? loaded.design : null;
      const sold = sales.find((each) => each.id === template.id);
      return {
        handle: template.handle,
        name: template.name,
        labelSize: design?.labelSize ?? null,
        timesSold: sold?.timesSold ?? 0,
        lastSold: sold?.lastSold ?? null,
        bottles: bottles
          .filter((bottle) => bottle.templateIds.includes(template.id))
          .map((bottle) => bottle.name),
        design,
      };
    }),
    broken: [
      ...broken.map(({ id, reason }) => ({ id, reason })),
      ...unsafe.map((request) => ({ id: request.id, reason: 'handle' })),
      ...noSource.map((request) => ({ id: request.id, reason: 'source_idea' })),
    ],
  };
}

/**
 * The label size an idea for this request must have: its own, when one of the request's bottles
 * has it; otherwise the request's first size, so the size check names it. Null when no requested
 * bottle has a label size.
 */
export function expectedSize(design: Design, request: InboxRequest): LabelSize | null {
  const own = request.sizes.find((size) => sameLabelSize(size.labelSize, design.labelSize));
  return (own ?? request.sizes[0])?.labelSize ?? null;
}

/** One version folder of a local idea, as scripts/studio-shop.mjs reads it. */
export interface LocalIdea {
  dir: string;
  requestHandle: string;
  candidate: Candidate;
  design: Design;
  /** Its report.json passed, for exactly this design. */
  passed: boolean;
  /** Already sent to the shop (pushed.json). */
  pushed: boolean;
}

/** A version folder as scripts/studio-shop-lib.mjs reads it (the files' JSON, unchecked). */
export interface IdeaFolder {
  dir: string;
  requestHandle: string;
  design: unknown;
  candidate: unknown;
  report: unknown;
  pushed: boolean;
}

const reportSchema = z.object({ checksum: z.string(), passed: z.boolean() });

/**
 * One version folder's idea, or why it cannot be read: its files, an id and version that match
 * its folder (`<id>/v<n>`). It has passed only if its report.json passed for exactly this design
 * (`checksum`: templateChecksum of design.json, as the check wrote it).
 */
export function readLocalIdea(
  folder: IdeaFolder,
  checksum: string,
): { ok: true; idea: LocalIdea } | { ok: false; dir: string; reason: string } {
  const { dir } = folder;
  const refuse = (reason: string) => ({ ok: false as const, dir, reason });
  const candidate = candidateSchema.safeParse(folder.candidate);
  if (!candidate.success) {
    const [issue] = candidate.error.issues;
    return refuse(
      `candidate.json: ${issue ? `${issue.path.join('.') || 'file'}: ${issue.message}` : 'invalid'}`,
    );
  }
  const design = parseDesignJson(JSON.stringify(folder.design));
  if (!design.ok) {
    const { code, path } = design.error;
    return refuse(`design.json: ${code}${path ? ` (${path})` : ''}`);
  }
  const [, id = '', version = ''] = /([^/]+)\/v([^/]+)$/.exec(dir) ?? [];
  if (candidate.data.id !== id) {
    return refuse(`its id "${candidate.data.id}" is not its folder's ("${id}")`);
  }
  if (String(candidate.data.version) !== version) {
    return refuse(
      `its version ${String(candidate.data.version)} is not its folder's (v${version})`,
    );
  }
  const report = reportSchema.safeParse(folder.report);
  return {
    ok: true,
    idea: {
      dir,
      requestHandle: folder.requestHandle,
      candidate: candidate.data,
      design: design.design,
      passed: report.success && report.data.passed && report.data.checksum === checksum,
      pushed: folder.pushed,
    },
  };
}

/**
 * The designs a new idea must not copy, besides the built-in templates (the check adds those):
 * the shop's templates (by handle, kept apart from idea ids), the ideas in the shop and the other
 * local ideas. The check skips an idea's own versions (same id).
 */
export function ideaOthers(
  inbox: Inbox,
  local: readonly LocalIdea[],
): { id: string; design: Design }[] {
  return [
    ...inbox.templates.flatMap((template) =>
      template.design ? [{ id: `shop-template:${template.handle}`, design: template.design }] : [],
    ),
    ...inbox.ideas.map((idea) => ({ id: idea.id, design: idea.design })),
    ...local.map((idea) => ({ id: idea.candidate.id, design: idea.design })),
  ];
}

/**
 * For an idea that recreates an approved one: the ids in `ideaOthers` it may look like, because
 * they are the same design at other label sizes (its family, their templates, and the other local
 * ideas of its request). For a new version of an idea whose label is in the shop: that label, and
 * the ones recreated from it in the app (they keep the design's id). Empty for any other idea.
 */
export function relatedIds(inbox: Inbox, local: readonly LocalIdea[], idea: LocalIdea): string[] {
  const request = inbox.requests.find((each) => each.handle === idea.requestHandle);
  const family = request?.recreates?.family;
  const { id, version } = idea.candidate;
  const before = inbox.ideas.filter(
    (each) => version > 1 && each.id === id && each.requestHandle === idea.requestHandle,
  );
  const handles = new Set(before.map((each) => each.templateHandle));
  const labels = inbox.templates
    .filter(
      ({ handle, design }) =>
        handles.has(handle) || (before.length > 0 && design?.templateId === id),
    )
    .map(({ handle }) => `shop-template:${handle}`);
  if (family === undefined) return labels;
  return [
    ...labels,
    ...inbox.ideas
      .filter((each) => each.family === family)
      .flatMap((each) => [
        each.id,
        ...(each.templateHandle ? [`shop-template:${each.templateHandle}`] : []),
      ]),
    ...local
      .filter((each) => each.requestHandle === idea.requestHandle)
      .map((each) => each.candidate.id),
  ];
}

/**
 * What is new in the shop since the last `pull`, for the Mac's check every few minutes: open
 * requests, and revisions asked for since (`taken`: the ones already there at the last pull). A
 * request taken before is `working`, so a run that failed is not started again every few minutes:
 * the morning run tries it again.
 */
export function newWork(
  inbox: Inbox,
  taken: readonly string[],
): { requests: string[]; revisions: string[] } {
  return {
    requests: inbox.requests
      .filter((request) => request.status === 'open')
      .map((request) => request.id),
    revisions: inbox.revisions.filter((id) => !taken.includes(id)),
  };
}

export interface PushPlan {
  push: { dir: string; requestId: string; details: IdeaDetails; design: Design }[];
  refused: { dir: string; reason: string }[];
}

/**
 * Which local ideas go to the shop: only checked ones that passed, at a label size of their
 * request, at most the number asked for per size (revisions aside), and a new version only where
 * the shop owner asked for a revision. Nothing is ever approved here: only the shop owner does.
 */
export function pushPlan(local: readonly LocalIdea[], inbox: Inbox): PushPlan {
  const plan: PushPlan = { push: [], refused: [] };
  const counts = new Map<string, number>();
  const count = (requestId: string, size: LabelSize) => `${requestId}@${sizeText(size)}`;
  // Ideas already in the shop count towards the number asked for.
  for (const idea of inbox.ideas) {
    if (idea.version !== 1) continue;
    const key = count(idea.requestId, idea.labelSize);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (const each of local) {
    if (each.pushed) continue;
    const refuse = (reason: string) => plan.refused.push({ dir: each.dir, reason });
    const request = inbox.requests.find((candidate) => candidate.handle === each.requestHandle);
    if (!request) {
      refuse(`its request "${each.requestHandle}" is not open (run "npm run studio:shop pull")`);
      continue;
    }
    if (!each.passed) {
      refuse('its checks did not pass (run "npm run studio:shop check")');
      continue;
    }
    const size = each.design.labelSize;
    if (!request.sizes.some((group) => sameLabelSize(group.labelSize, size))) {
      refuse(`none of its bottles has a label of ${sizeText(size)}`);
      continue;
    }
    const { id, version } = each.candidate;
    if (version > 1) {
      const revision = inbox.ideas.some(
        (idea) =>
          inbox.revisions.includes(idea.entryId) &&
          idea.requestId === request.id &&
          idea.id === id &&
          idea.version === version - 1,
      );
      if (!revision) {
        refuse(`no revision of version ${String(version - 1)} was asked for`);
        continue;
      }
    } else if (inbox.ideas.some((idea) => idea.id === id)) {
      refuse(`an idea "${id}" is in the shop already: a new idea needs a new id`);
      continue;
    } else {
      const key = count(request.id, size);
      const used = counts.get(key) ?? 0;
      if (used >= request.ideaCount) {
        refuse(`more ideas than asked for (${String(request.ideaCount)} for ${sizeText(size)})`);
        continue;
      }
      counts.set(key, used + 1);
    }
    plan.push.push({
      dir: each.dir,
      requestId: request.id,
      details: ideaDetailsOf(each.candidate),
      design: each.design,
    });
  }
  return plan;
}

/**
 * The open requests that got ideas in this push, each with its note: all its ideas in the shop
 * now, one per idea (the newest version), by label size.
 */
export function finishedRequests(
  inbox: Inbox,
  sent: readonly Pick<PushPlan['push'][number], 'requestId' | 'details' | 'design'>[],
): { id: string; note: string }[] {
  return inbox.requests
    .filter(
      (request) => request.status !== 'done' && sent.some((each) => each.requestId === request.id),
    )
    .map((request) => {
      const designs = new Map<string, Design>();
      for (const idea of inbox.ideas) {
        if (idea.requestId === request.id) designs.set(idea.id, idea.design);
      }
      for (const each of sent) {
        if (each.requestId === request.id) designs.set(each.details.id, each.design);
      }
      return {
        id: request.id,
        note: requestNote(
          [...designs.values()],
          request.sizes.map((size) => size.labelSize),
        ),
      };
    });
}

/** The note under a finished request: how many ideas for which label size, and which got none. */
export function requestNote(designs: readonly Design[], sizes: readonly LabelSize[] = []): string {
  if (designs.length === 0) return 'No ideas passed the checks this time.';
  const missing = sizes.filter(
    (size) => !designs.some((design) => sameLabelSize(design.labelSize, size)),
  );
  const counts = new Map<string, number>();
  for (const design of designs) {
    const key = sizeText(design.labelSize);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const parts = [...counts].map(
    ([size, n]) => `${String(n)} ${n === 1 ? 'idea' : 'ideas'} for ${size}`,
  );
  const none = missing.length > 0 ? `; none for ${missing.map(sizeText).join(', ')}` : '';
  return `${parts.join(', ')}${none}.`;
}

const plural = (n: number, one: string, many: string) => `${String(n)} ${n === 1 ? one : many}`;

/** What `npm run studio:shop pull` prints for Claude Code: the work, and where it goes. */
export function inboxSummary(inbox: Inbox): string {
  const lines: string[] = [];
  if (inbox.requests.length === 0 && inbox.revisions.length === 0) {
    lines.push('No open requests and no revisions: nothing to do.', '');
  }
  for (const request of inbox.requests) {
    lines.push(
      `${request.handle} (${request.status}, requested ${request.requestedAt.slice(0, 10)})`,
      `  Brief: ${request.brief}`,
      ...(request.recreates
        ? [
            `  Recreate the approved idea "${request.recreates.title.en}" (${request.recreates.id} v${String(
              request.recreates.version,
            )}, ${sizeText(request.recreates.labelSize)}): the same design, laid out again for each label size below (its design: "recreates" in the inbox)`,
          ]
        : []),
      `  ${plural(request.ideaCount, 'idea', 'ideas')} for each label size:`,
      ...request.sizes.map(
        ({ labelSize, bottles }) =>
          `    ${sizeText(labelSize)}: ${bottles
            .map(
              (bottle) =>
                `${bottle.name} (${[
                  bottle.shape,
                  bottle.glassColor && `glass ${bottle.glassColor}`,
                  bottle.capsuleColor && `capsule ${bottle.capsuleColor}`,
                ]
                  .filter(Boolean)
                  .join(', ')})`,
            )
            .join(', ')}`,
      ),
      ...(request.withoutSize.length > 0
        ? [`  Without a label size, no ideas: ${request.withoutSize.join(', ')}`]
        : []),
      `  New ideas: ${SHOP_IDEAS_DIR}/${request.handle}/<id>/v1/`,
      '',
    );
  }
  if (inbox.revisions.length > 0) {
    lines.push('Revisions asked for:');
    for (const entryId of inbox.revisions) {
      const idea = inbox.ideas.find((each) => each.entryId === entryId);
      if (!idea) continue;
      lines.push(
        `  ${idea.id} v${String(idea.version)} ("${idea.title.en}", ${sizeText(idea.labelSize)}): ${
          idea.comment ? `"${idea.comment}"` : 'no comment'
        }`,
        ...(idea.conversation && idea.conversation.length > 0
          ? [
              `    Follow its whole conversation, not only this comment: "conversation" of the idea in the inbox (${plural(
                idea.conversation.length,
                'message',
                'messages',
              )})`,
            ]
          : []),
        ...(idea.templateHandle
          ? [
              `    Its label is in the shop as "${idea.templateHandle}": start from that design ("templates" in the inbox), the shop owner may have changed it`,
            ]
          : []),
        idea.requestHandle
          ? `    -> ${SHOP_IDEAS_DIR}/${idea.requestHandle}/${idea.id}/v${String(idea.version + 1)}/`
          : '    (its request was deleted: no revision)',
      );
    }
    lines.push('');
  }
  lines.push(
    `The shop: ${plural(inbox.templates.length, 'label template', 'label templates')}, ${plural(
      inbox.ideas.length,
      'earlier idea',
      'earlier ideas',
    )} with the shop owner's decisions, ${plural(inbox.broken.length, 'broken entry', 'broken entries')}.`,
  );
  return lines.join('\n');
}

/** A message of the shop owner that waits for Claude's answer, with what is needed for it. */
export interface ChatThread {
  entryId: string;
  id: string;
  version: number;
  title: IdeaDetails['title'];
  description: string;
  rationale: string;
  status: IdeaStatus;
  requestHandle: string | null;
  brief: string | null;
  labelSize: LabelSize;
  /** The newest message's time: the answer names it (`to`). */
  answerTo: string;
  conversation: ChatEntry[];
  design: Design;
}

export function chatThreads(
  requests: readonly TemplateRequest[],
  ideas: readonly TemplateIdea[],
): ChatThread[] {
  return ideas.flatMap((idea) => {
    const message = unanswered(idea);
    if (!message) return [];
    const request = requests.find((each) => each.id === idea.requestId);
    const { id, version, title, description, rationale } = idea.details;
    return [
      {
        entryId: idea.id,
        id,
        version,
        title,
        description,
        rationale,
        status: idea.status,
        requestHandle: request?.handle ?? null,
        brief: request?.brief ?? null,
        labelSize: idea.design.labelSize,
        answerTo: message.at,
        conversation: conversation(idea, ideas),
        design: idea.design,
      },
    ];
  });
}

/** The Mac writes that it looked at most this often per request (assumption). */
export const CHECK_STAMP_MS = 5 * 60 * 1000;

/**
 * The requests with work for Claude (open or at work, a revision asked for, a message without an
 * answer) whose `checked_at` is older than CHECK_STAMP_MS: the Mac writes there that it looked, so
 * the admin page can say so.
 */
export function checksDue(
  requests: readonly TemplateRequest[],
  ideas: readonly TemplateIdea[],
  now: number,
): string[] {
  const busy = new Set(
    ideas
      .filter(
        (idea) =>
          awaitsAnswer(idea) ||
          (idea.status === 'revision_requested' && isNewestVersion(idea, ideas)),
      )
      .map((idea) => idea.requestId),
  );
  return requests
    .filter((request) => request.status !== 'done' || busy.has(request.id))
    .filter(
      (request) =>
        request.checkedAt === undefined || now - Date.parse(request.checkedAt) >= CHECK_STAMP_MS,
    )
    .map((request) => request.id);
}

/** The key of a message's tries, in the chat file. */
export function messageKey(thread: Pick<ChatThread, 'entryId' | 'answerTo'>): string {
  return `${thread.entryId}@${thread.answerTo}`;
}

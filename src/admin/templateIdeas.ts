// Template ideas in the shop (the owner's plan of 2026-12-17; docs/specs/admin.md, "Template
// ideas"): the shop owner requests label ideas for bottles they choose ("Template request"), the
// owner's own Claude Code makes them ("Template idea"), and the shop owner reviews them in this
// admin page. Both are metaobject entries of definitions the shop sets up by these exact names.
// Read, checked and written here, for the admin page and for Claude Code's script alike.
import { z } from 'zod';
import type { Design } from '../model/schema';
import { parseDesignJson } from '../model/serialize';
import type { LabelSize } from '../print/geometry';
import { candidateSchema, type Candidate } from '../studio/candidate';
import {
  AdminApiError,
  CREATE,
  UPDATE,
  adminQuery,
  definitionOf,
  idList,
  MAX_TEMPLATE_BYTES,
  mutationId,
  templateBytes,
  TemplateTooLargeError,
  type AdminBottle,
  type Fetch,
} from './api';
import { parseChat, type ChatMessage } from './ideaChat';

export const TEMPLATE_REQUEST_DEFINITION = 'Template request';
export const TEMPLATE_IDEA_DEFINITION = 'Template idea';

/** Ideas per request and label size (the owner's decision of 2026-12-18; three before). */
export const MAX_IDEAS_PER_REQUEST = 10;
/** The number a new request starts with (assumption: a short review, as the studio's batches). */
export const DEFAULT_IDEAS_PER_REQUEST = 3;
/** The brief's length, in characters (assumption). */
export const MAX_BRIEF_LENGTH = 1000;

/** open: waits for Claude Code; working: Claude Code is on it; done: its ideas are written. */
export const REQUEST_STATUSES = ['open', 'working', 'done'] as const;
export const IDEA_STATUSES = [
  'pending_review',
  'revision_requested',
  'rejected',
  'approved',
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];
export type IdeaStatus = (typeof IDEA_STATUSES)[number];

/**
 * An idea's details: a studio candidate's metadata, without its status (the entry has it) and the
 * photo filter of the studio's own preview.
 */
export const ideaDetailsSchema = candidateSchema.omit({ status: true, photoFilter: true });
export type IdeaDetails = z.infer<typeof ideaDetailsSchema>;

/** A candidate's metadata as an idea's details. */
export function ideaDetailsOf(candidate: Candidate): IdeaDetails {
  return ideaDetailsSchema.parse(
    Object.fromEntries(
      Object.entries(candidate).filter(([key]) => key !== 'status' && key !== 'photoFilter'),
    ),
  );
}

export interface TemplateRequest {
  id: string;
  handle: string;
  brief: string;
  bottleIds: string[];
  /** Ideas wanted for each label size among the bottles. */
  ideaCount: number;
  status: RequestStatus;
  requestedAt: string;
  /** Claude Code's note when it is done, for example why it made fewer ideas. */
  note: string | null;
  /** The approved idea to recreate for these bottles (`source_idea`), if it asks for that. */
  sourceIdeaId?: string;
  /** When the shop owner's Mac last looked for work on it (`checked_at`, optional). */
  checkedAt?: string;
}

export interface TemplateIdea {
  id: string;
  handle: string;
  requestId: string;
  details: IdeaDetails;
  /** Made at the label size of its bottles: `design.labelSize`. */
  design: Design;
  status: IdeaStatus;
  comment: string | null;
  decidedAt: string | null;
  /** The Label template made from it, once approved. */
  templateId: string | null;
  /** The conversation (ideaChat.ts): the shop owner's and Claude's messages, if any. */
  chatShop?: ChatMessage[];
  chatClaude?: ChatMessage[];
}

/** A parsed entry, or the field that is broken. */
export type Parsed<T> = { ok: true; value: T } | { ok: false; id: string; reason: string };

export interface MetaobjectNode {
  id: string;
  handle: string;
  fields: { key: string; value: string | null }[];
}

const brief = z.string().trim().min(1).max(MAX_BRIEF_LENGTH);
const ideaCount = z.int().min(1).max(MAX_IDEAS_PER_REQUEST);
const gid = z.string().regex(/^gid:\/\/shopify\/\w+\/\d+$/);
const dateTime = z.iso.datetime({ offset: true });
const date = z.iso.date();

const fieldOf = (node: MetaobjectNode) => (key: string) =>
  node.fields.find((each) => each.key === key)?.value ?? null;

function parseJson(text: string | null): unknown {
  try {
    return JSON.parse(text ?? '');
  } catch {
    return undefined;
  }
}

export function parseRequest(node: MetaobjectNode): Parsed<TemplateRequest> {
  const field = fieldOf(node);
  const refuse = (reason: string) => ({ ok: false as const, id: node.id, reason });
  const parsedBrief = brief.safeParse(field('brief') ?? '');
  if (!parsedBrief.success) return refuse('brief');
  const bottleIds = idList(field('bottles'));
  if (bottleIds.length === 0) return refuse('bottles');
  const count = ideaCount.safeParse(Number(field('idea_count')));
  if (!count.success) return refuse('idea_count');
  const status = z.enum(REQUEST_STATUSES).safeParse(field('status'));
  if (!status.success) return refuse('status');
  const requestedAt = dateTime.safeParse(field('requested_at'));
  if (!requestedAt.success) return refuse('requested_at');
  const sourceIdeaId = field('source_idea');
  if (sourceIdeaId && !gid.safeParse(sourceIdeaId).success) return refuse('source_idea');
  // Only shows a line: a broken one is as if the Mac had never looked.
  const checked = dateTime.safeParse(field('checked_at'));
  return {
    ok: true,
    value: {
      id: node.id,
      handle: node.handle,
      brief: parsedBrief.data,
      bottleIds,
      ideaCount: count.data,
      status: status.data,
      requestedAt: requestedAt.data,
      note: field('note')?.trim() || null,
      ...(sourceIdeaId ? { sourceIdeaId } : {}),
      ...(checked.success ? { checkedAt: checked.data } : {}),
    },
  };
}

export function parseIdea(node: MetaobjectNode): Parsed<TemplateIdea> {
  const field = fieldOf(node);
  const refuse = (reason: string) => ({ ok: false as const, id: node.id, reason });
  const requestId = gid.safeParse(field('request'));
  if (!requestId.success) return refuse('request');
  const details = ideaDetailsSchema.safeParse(parseJson(field('details')));
  if (!details.success) return refuse('details');
  const design = parseDesignJson(field('design') ?? '');
  if (!design.ok) return refuse('design');
  const status = z.enum(IDEA_STATUSES).safeParse(field('status'));
  if (!status.success) return refuse('status');
  const decidedAt = field('decided_at');
  if (decidedAt && !date.safeParse(decidedAt).success) return refuse('decided_at');
  const templateId = field('template');
  if (templateId && !gid.safeParse(templateId).success) return refuse('template');
  const chatShop = parseChat(field('chat_shop'));
  if (!chatShop) return refuse('chat_shop');
  const chatClaude = parseChat(field('chat_claude'));
  if (!chatClaude) return refuse('chat_claude');
  return {
    ok: true,
    value: {
      id: node.id,
      handle: node.handle,
      requestId: requestId.data,
      details: details.data,
      design: design.design,
      status: status.data,
      comment: field('comment')?.trim() || null,
      decidedAt: decidedAt || null,
      templateId: templateId || null,
      ...(chatShop.length > 0 ? { chatShop } : {}),
      ...(chatClaude.length > 0 ? { chatClaude } : {}),
    },
  };
}

export interface RequestInput {
  brief: string;
  bottleIds: readonly string[];
  ideaCount: number;
  requestedAt: string;
  /** Recreate this approved idea, instead of making new ones. */
  sourceIdeaId?: string;
}

/** A new request's fields; throws for a broken one (the page checks before it sends). */
export function requestFields(input: RequestInput) {
  const bottleIds = z.array(z.string().min(1)).min(1).parse(input.bottleIds);
  return [
    { key: 'brief', value: brief.parse(input.brief) },
    { key: 'bottles', value: JSON.stringify(bottleIds) },
    { key: 'idea_count', value: String(ideaCount.parse(input.ideaCount)) },
    { key: 'status', value: 'open' satisfies RequestStatus },
    { key: 'requested_at', value: dateTime.parse(input.requestedAt) },
    ...(input.sourceIdeaId ? [{ key: 'source_idea', value: gid.parse(input.sourceIdeaId) }] : []),
  ];
}

export interface IdeaInput {
  requestId: string;
  details: IdeaDetails;
  design: Design;
}

/** A new idea's fields, waiting for review; a design over the JSON field limit is refused. */
export function ideaFields({ requestId, details, design }: IdeaInput) {
  const bytes = templateBytes(design);
  if (bytes > MAX_TEMPLATE_BYTES) throw new TemplateTooLargeError(bytes);
  return [
    { key: 'request', value: requestId },
    { key: 'details', value: JSON.stringify(ideaDetailsSchema.parse(details)) },
    { key: 'design', value: JSON.stringify(design) },
    { key: 'status', value: 'pending_review' satisfies IdeaStatus },
  ];
}

export interface Decision {
  status: Exclude<IdeaStatus, 'pending_review'>;
  comment: string;
  decidedAt: string;
  /** The Label template made from an approved idea. */
  templateId?: string;
}

/**
 * A revision says what to change. A rejection may say why, so the next drafts learn from it, but
 * need not (the project owner, 2026-12-26).
 */
export function needsComment(status: Decision['status']): boolean {
  return status === 'revision_requested';
}

/** The fields a decision changes; throws when a revision has no comment. */
export function decisionFields({ status, comment, decidedAt, templateId }: Decision) {
  const text = comment.trim();
  if (needsComment(status) && text === '') throw new Error(`A ${status} needs a comment.`);
  return [
    { key: 'status', value: status },
    { key: 'comment', value: text },
    { key: 'decided_at', value: date.parse(decidedAt) },
    ...(templateId ? [{ key: 'template', value: templateId }] : []),
  ];
}

/**
 * Each idea's family, by entry id: an idea, its versions and everything recreated from it for
 * other bottles share one (the first idea's id). A family is one design at several label sizes,
 * so its members are no near copies of each other.
 */
export function ideaFamilies(
  requests: readonly Pick<TemplateRequest, 'id' | 'sourceIdeaId'>[],
  ideas: readonly Pick<TemplateIdea, 'id' | 'requestId' | 'details'>[],
): Map<string, string> {
  const sources = new Map(requests.map((request) => [request.id, request.sourceIdeaId]));
  const byId = new Map(ideas.map((idea) => [idea.id, idea]));
  return new Map(
    ideas.map((idea) => {
      let first = idea;
      // The shop's entries can be edited: never go round in a circle.
      const seen = new Set([idea.id]);
      for (;;) {
        const source = byId.get(sources.get(first.requestId) ?? '');
        if (!source || seen.has(source.id)) break;
        seen.add(source.id);
        first = source;
      }
      return [idea.id, first.details.id];
    }),
  );
}

export function sameLabelSize(a: LabelSize, b: LabelSize | null): boolean {
  return (
    b !== null && Math.abs(a.widthMm - b.widthMm) < 1e-6 && Math.abs(a.heightMm - b.heightMm) < 1e-6
  );
}

/**
 * The requested bottles by label size, in order: bottles of the same size share their ideas,
 * each other size gets its own. Bottles without a label size cannot get ideas.
 */
export function sizeGroups(bottles: readonly AdminBottle[]): {
  groups: { labelSize: LabelSize; bottles: AdminBottle[] }[];
  withoutSize: AdminBottle[];
} {
  const groups: { labelSize: LabelSize; bottles: AdminBottle[] }[] = [];
  const withoutSize: AdminBottle[] = [];
  for (const bottle of bottles) {
    const { labelSize } = bottle;
    if (!labelSize) {
      withoutSize.push(bottle);
      continue;
    }
    const group = groups.find((each) => sameLabelSize(each.labelSize, labelSize));
    if (group) group.bottles.push(bottle);
    else groups.push({ labelSize, bottles: [bottle] });
  }
  return { groups, withoutSize };
}

const definitionNamesSchema = z.object({
  metaobjectDefinitions: z.object({ nodes: z.array(z.object({ name: z.string() })) }),
});

/** The shop has both definitions (set up once, see the Shopify app's SETUP.md). */
export async function templateIdeasReady(fetchFn?: Fetch): Promise<boolean> {
  const data = definitionNamesSchema.parse(
    await adminQuery('{ metaobjectDefinitions(first: 50) { nodes { name } } }', {}, fetchFn),
  );
  const names = new Set(
    data.metaobjectDefinitions.nodes.map((node) => node.name.trim().toLowerCase()),
  );
  return [TEMPLATE_REQUEST_DEFINITION, TEMPLATE_IDEA_DEFINITION].every((name) =>
    names.has(name.toLowerCase()),
  );
}

const nodesSchema = z.object({
  metaobjects: z.object({
    nodes: z.array(
      z.object({
        id: z.string(),
        handle: z.string(),
        fields: z.array(z.object({ key: z.string(), value: z.string().nullable() })),
      }),
    ),
  }),
});

/** Every entry of a definition (assumption: at most 250, far more than a shop's review needs). */
async function entries(definition: string, fetchFn?: Fetch): Promise<MetaobjectNode[]> {
  const { type } = await definitionOf(definition, fetchFn);
  const data = nodesSchema.parse(
    await adminQuery(
      `query Entries($type: String!) {
        metaobjects(type: $type, first: 250) { nodes { id handle fields { key value } } }
      }`,
      { type },
      fetchFn,
    ),
  );
  return data.metaobjects.nodes;
}

/** An entry that could not be read, with the broken field. */
export type Refused = Extract<Parsed<unknown>, { ok: false }>;

function split<T>(parsed: Parsed<T>[]): { values: T[]; broken: Refused[] } {
  const values: T[] = [];
  const broken: Refused[] = [];
  for (const each of parsed) {
    if (each.ok) values.push(each.value);
    else broken.push(each);
  }
  return { values, broken };
}

/** The shop's requests, newest first, and the entries that could not be read. */
export async function listTemplateRequests(
  fetchFn?: Fetch,
): Promise<{ requests: TemplateRequest[]; broken: Refused[] }> {
  const { values, broken } = split(
    (await entries(TEMPLATE_REQUEST_DEFINITION, fetchFn)).map(parseRequest),
  );
  values.sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  return { requests: values, broken };
}

/** The shop's ideas, and the entries that could not be read. */
export async function listTemplateIdeas(
  fetchFn?: Fetch,
): Promise<{ ideas: TemplateIdea[]; broken: Refused[] }> {
  const { values, broken } = split(
    (await entries(TEMPLATE_IDEA_DEFINITION, fetchFn)).map(parseIdea),
  );
  return { ideas: values, broken };
}

async function create(
  definition: string,
  fields: { key: string; value: string }[],
  fetchFn?: Fetch,
): Promise<string> {
  const { type } = await definitionOf(definition, fetchFn);
  return mutationId(
    await adminQuery(CREATE, { metaobject: { type, fields } }, fetchFn),
    'metaobjectCreate',
  );
}

async function update(id: string, fields: { key: string; value: string }[], fetchFn?: Fetch) {
  mutationId(await adminQuery(UPDATE, { id, metaobject: { fields } }, fetchFn), 'metaobjectUpdate');
}

/** The shop owner's request (the admin page). Returns its id. */
export async function createTemplateRequest(input: RequestInput, fetchFn?: Fetch): Promise<string> {
  return create(TEMPLATE_REQUEST_DEFINITION, requestFields(input), fetchFn);
}

/** The shop owner's Mac looked for work on this request (its check every minute). */
export async function markChecked(id: string, at: string, fetchFn?: Fetch): Promise<void> {
  await update(id, [{ key: 'checked_at', value: dateTime.parse(at) }], fetchFn);
}

/** Claude Code takes a request (`working`) and finishes it (`done`, with a short note). */
export async function setRequestStatus(
  id: string,
  status: RequestStatus,
  note: string,
  fetchFn?: Fetch,
): Promise<void> {
  await update(
    id,
    [
      { key: 'status', value: status },
      { key: 'note', value: note },
    ],
    fetchFn,
  );
}

/** Claude Code's idea for a request. Returns its id. */
export async function createTemplateIdea(input: IdeaInput, fetchFn?: Fetch): Promise<string> {
  return create(TEMPLATE_IDEA_DEFINITION, ideaFields(input), fetchFn);
}

/** The shop owner's decision on an idea (the admin page). */
export async function decideIdea(id: string, decision: Decision, fetchFn?: Fetch): Promise<void> {
  await update(id, decisionFields(decision), fetchFn);
}

/**
 * The entries to delete for a rejected idea, itself last: its earlier versions go with it, or the
 * one before would count as a revision still to make. Empty for an idea that is not rejected or
 * has a newer version; a version that was approved (its label is in the shop) always stays.
 */
export function ideaVersionsToDelete(idea: TemplateIdea, ideas: readonly TemplateIdea[]): string[] {
  if (idea.status !== 'rejected') return [];
  const versions = ideas.filter(
    (each) => each.requestId === idea.requestId && each.details.id === idea.details.id,
  );
  if (versions.some((each) => each.details.version > idea.details.version)) return [];
  return [
    ...versions
      .filter(
        (each) => each.id !== idea.id && each.status !== 'approved' && each.templateId === null,
      )
      .sort((a, b) => a.details.version - b.details.version)
      .map((each) => each.id),
    idea.id,
  ];
}

/**
 * The version that stays when a rejected idea is deleted and that a revision was asked for: it is
 * simply approved again, or that revision would count as still to make. Null if there is none.
 */
export function versionToRestore(
  idea: TemplateIdea,
  ideas: readonly TemplateIdea[],
): TemplateIdea | null {
  const deleted = ideaVersionsToDelete(idea, ideas);
  if (deleted.length === 0) return null;
  const [newest] = ideas
    .filter(
      (each) =>
        each.requestId === idea.requestId &&
        each.details.id === idea.details.id &&
        !deleted.includes(each.id),
    )
    .sort((a, b) => b.details.version - a.details.version);
  return newest?.status === 'revision_requested' ? { ...newest, status: 'approved' } : null;
}

const DELETE = `mutation Delete($id: ID!) {
  metaobjectDelete(id: $id) { deletedId userErrors { message code } }
}`;

const deletedSchema = z.object({
  metaobjectDelete: z.object({
    deletedId: z.string().nullable(),
    userErrors: z.array(z.object({ message: z.string(), code: z.string().nullable() })),
  }),
});

/**
 * Deletes a rejected idea and its earlier versions from the shop for good (the admin page, after
 * the shop owner confirmed). Returns the deleted entries' ids. If one fails, the rejected version
 * is still there, so it can be tried again.
 */
export async function deleteIdea(
  idea: TemplateIdea,
  ideas: readonly TemplateIdea[],
  fetchFn?: Fetch,
): Promise<string[]> {
  const ids = ideaVersionsToDelete(idea, ideas);
  const restored = versionToRestore(idea, ideas);
  // First: if it fails, nothing is deleted, and it can be tried again.
  if (restored) {
    const { comment, decidedAt } = restored;
    const decision = { comment: comment ?? '', decidedAt: decidedAt ?? localDate() };
    await decideIdea(restored.id, { status: 'approved', ...decision }, fetchFn);
  }
  for (const id of ids) {
    const { deletedId, userErrors } = deletedSchema.parse(
      await adminQuery(DELETE, { id }, fetchFn),
    ).metaobjectDelete;
    // Gone already, for example after a try that stopped half-way: that is what we want.
    const errors = userErrors.filter((error) => error.code !== 'RECORD_NOT_FOUND');
    if (errors.length > 0) throw new AdminApiError(errors.map((error) => error.message).join(' '));
    if (!deletedId && userErrors.length === 0) throw new AdminApiError('Shopify sent no result.');
  }
  return ids;
}

/** A day as the shop stores dates (YYYY-MM-DD), in local time. */
export function localDate(date: Date = new Date()): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${String(date.getFullYear())}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

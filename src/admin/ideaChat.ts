// The conversation about a template idea (docs/specs/admin.md, "Conversation"): the shop owner
// writes at the "Feedback" field, the owner's own Claude Code answers through the shop. Each side
// has its own JSON field on the "Template idea" entry (`chat_shop`, `chat_claude`) and writes only
// that one, so neither can overwrite the other's messages. Pure functions, and the write.
import { z } from 'zod';
import {
  adminQuery,
  AdminApiError,
  MAX_TEMPLATE_BYTES,
  mutationId,
  UPDATE,
  type Fetch,
} from './api';
import type { TemplateIdea, TemplateRequest } from './templateIdeas';

/** A message's length, in characters (assumption; also the feedback field's limit). */
export const MAX_MESSAGE_LENGTH = 2000;

const messageSchema = z.object({
  at: z.iso.datetime({ offset: true }),
  text: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
  /** Claude's answer: the time (`at`) of the shop owner's newest message it had read. */
  to: z.iso.datetime({ offset: true }).optional(),
});
export type ChatMessage = z.infer<typeof messageSchema>;
export type ChatSide = 'shop' | 'claude';
export const CHAT_FIELDS = { shop: 'chat_shop', claude: 'chat_claude' } as const;

/** One side's messages, oldest first; none without a field; null when it is broken. */
export function parseChat(value: string | null): ChatMessage[] | null {
  if (!value) return [];
  try {
    const parsed = z.array(messageSchema).safeParse(JSON.parse(value));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export interface ChatEntry {
  from: ChatSide;
  /** When it was written; null for a decision's comment and for what changed in a version. */
  at: string | null;
  text: string;
  version: number;
}

const versionsOf = (idea: TemplateIdea, ideas: readonly TemplateIdea[]) =>
  ideas.filter((other) => other.details.id === idea.details.id);

/**
 * The whole conversation up to this version, oldest first: for each version what Claude changed,
 * the messages of both sides, and the comment of a decision. The idea's own revision or rejection
 * is left out: the page shows it with its date.
 */
export function conversation(idea: TemplateIdea, ideas: readonly TemplateIdea[]): ChatEntry[] {
  return versionsOf(idea, ideas)
    .filter((each) => each.details.version <= idea.details.version)
    .sort((a, b) => a.details.version - b.details.version)
    .flatMap((each) => {
      const { version, revisionNote } = each.details;
      const entry = (from: ChatSide) => (message: ChatMessage) => ({
        from,
        at: message.at,
        text: message.text,
        version,
      });
      const messages = [
        ...(each.chatShop ?? []).map(entry('shop')),
        ...(each.chatClaude ?? []).map(entry('claude')),
      ].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
      const comment = each.id !== idea.id || each.status === 'approved' ? each.comment : null;
      return [
        ...(revisionNote
          ? [{ from: 'claude' as const, at: null, text: revisionNote, version }]
          : []),
        ...messages,
        ...(comment ? [{ from: 'shop' as const, at: null, text: comment, version }] : []),
      ];
    });
}

/** The newest version carries the conversation on; older ones only show their part. */
export function isNewestVersion(idea: TemplateIdea, ideas: readonly TemplateIdea[]): boolean {
  return versionsOf(idea, ideas).every((other) => other.details.version <= idea.details.version);
}

/** The shop owner's newest message, if Claude has not answered it yet. */
export function unanswered(
  idea: Pick<TemplateIdea, 'chatShop' | 'chatClaude'>,
): ChatMessage | null {
  const newest = idea.chatShop?.at(-1);
  if (!newest) return null;
  const answered = (idea.chatClaude ?? []).some(
    (answer) => answer.to !== undefined && Date.parse(answer.to) >= Date.parse(newest.at),
  );
  return answered ? null : newest;
}

export function awaitsAnswer(idea: Pick<TemplateIdea, 'chatShop' | 'chatClaude'>): boolean {
  return unanswered(idea) !== null;
}

/** Something is on its way from Claude: an answer, a request's ideas or a new version. */
export function waitsForClaude(
  requests: readonly Pick<TemplateRequest, 'status'>[],
  ideas: readonly TemplateIdea[],
): boolean {
  return (
    requests.some((request) => request.status !== 'done') ||
    ideas.some(
      (idea) =>
        awaitsAnswer(idea) ||
        (idea.status === 'revision_requested' && isNewestVersion(idea, ideas)),
    )
  );
}

/** A failed try to answer waits this long for the next one (assumption). */
const RETRY_MS = 30 * 60 * 1000;
/** Tries to answer one message (assumption: then something is wrong that a retry cannot fix). */
const MAX_TRIES = 6;

/** Whether the Mac should (again) start Claude Code for a message: never in a tight loop. */
export function answerDue(
  tries: { count: number; last: string } | undefined,
  now: number,
): boolean {
  if (!tries) return true;
  return tries.count < MAX_TRIES && now - Date.parse(tries.last) >= RETRY_MS;
}

/** The field is full (Shopify's limit for a JSON field). */
export class ChatFullError extends AdminApiError {}

const chatFieldSchema = z.object({
  metaobject: z.object({ field: z.object({ value: z.string().nullable() }).nullable() }).nullable(),
});

/**
 * Adds a message to one side's field, after the ones the shop has now (another tab may have
 * written). Returns them all. A field that cannot be read is never overwritten.
 */
export async function appendMessage(
  ideaId: string,
  side: ChatSide,
  message: ChatMessage,
  fetchFn?: Fetch,
): Promise<ChatMessage[]> {
  const next = messageSchema.parse(message);
  const key = CHAT_FIELDS[side];
  const { metaobject } = chatFieldSchema.parse(
    await adminQuery(
      'query Chat($id: ID!, $key: String!) { metaobject(id: $id) { field(key: $key) { value } } }',
      { id: ideaId, key },
      fetchFn,
    ),
  );
  const before = parseChat(metaobject?.field?.value ?? null);
  if (!before) throw new AdminApiError(`The field "${key}" cannot be read.`);
  const messages = [...before, next];
  const value = JSON.stringify(messages);
  if (new TextEncoder().encode(value).length > MAX_TEMPLATE_BYTES) {
    throw new ChatFullError(`The field "${key}" is full.`);
  }
  mutationId(
    await adminQuery(UPDATE, { id: ideaId, metaobject: { fields: [{ key, value }] } }, fetchFn),
    'metaobjectUpdate',
  );
  return messages;
}

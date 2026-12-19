import { describe, expect, it } from 'vitest';
import { sampleCandidate, sampleDesign } from '../studio/testing';
import {
  answerDue,
  appendMessage,
  awaitsAnswer,
  ChatFullError,
  conversation,
  isNewestVersion,
  parseChat,
  waitsForClaude,
  type ChatMessage,
} from './ideaChat';
import { ideaDetailsOf, parseIdea, type TemplateIdea } from './templateIdeas';

const said = (minute: number, text: string, to?: string): ChatMessage => ({
  at: `2026-12-19T10:${String(minute).padStart(2, '0')}:00.000Z`,
  text,
  ...(to ? { to } : {}),
});

function idea(id: string, version: number, overrides: Partial<TemplateIdea> = {}): TemplateIdea {
  return {
    id: `${id}-v${String(version)}`,
    handle: id,
    requestId: 'r1',
    details: ideaDetailsOf(
      sampleCandidate({
        id,
        version,
        ...(version > 1 ? { revisionNote: 'Bigger candle.' } : {}),
      }),
    ),
    design: sampleDesign(),
    status: 'pending_review',
    comment: null,
    decidedAt: null,
    templateId: null,
    ...overrides,
  };
}

const bigger = said(1, 'Could the candle be bigger?');

describe('the conversation about an idea (the shop owner and Claude)', () => {
  it('reads the messages, none without a field, and refuses a broken field', () => {
    expect(parseChat(null)).toEqual([]);
    expect(parseChat('')).toEqual([]);
    expect(parseChat(JSON.stringify([bigger]))).toEqual([bigger]);
    expect(parseChat('[{"text":"no date"}]')).toBeNull();
    expect(parseChat('hello')).toBeNull();
  });

  it("is read with the idea; a broken field is named like the idea's other fields", () => {
    const node = (chat: string) => ({
      id: 'gid://shopify/Metaobject/60',
      handle: 'frog',
      fields: [
        { key: 'request', value: 'gid://shopify/Metaobject/50' },
        { key: 'details', value: JSON.stringify(ideaDetailsOf(sampleCandidate())) },
        { key: 'design', value: JSON.stringify(sampleDesign()) },
        { key: 'status', value: 'pending_review' },
        { key: 'chat_shop', value: chat },
      ],
    });
    expect(parseIdea(node(JSON.stringify([bigger])))).toMatchObject({
      ok: true,
      value: { chatShop: [bigger] },
    });
    expect(parseIdea(node('{'))).toMatchObject({ ok: false, reason: 'chat_shop' });
  });

  it('shows both sides in order, across versions, with the comments and what changed', () => {
    const first = idea('frog', 1, {
      status: 'revision_requested',
      comment: 'Yes, make it bigger.',
      chatShop: [bigger],
      chatClaude: [said(2, 'Yes, by a third. Shall I?', bigger.at)],
    });
    const second = idea('frog', 2, { chatShop: [said(9, 'Lovely!')] });
    const other = idea('tiles', 1, { chatShop: [said(3, 'Not this one')] });
    const ideas = [second, other, first];
    expect(conversation(second, ideas).map((each) => [each.version, each.from, each.text])).toEqual(
      [
        [1, 'shop', 'Could the candle be bigger?'],
        [1, 'claude', 'Yes, by a third. Shall I?'],
        [1, 'shop', 'Yes, make it bigger.'],
        [2, 'claude', 'Bigger candle.'],
        [2, 'shop', 'Lovely!'],
      ],
    );
    // The older version keeps its own part; its own decision is shown with its date by the page.
    expect(conversation(first, ideas).map((each) => each.text)).toEqual([
      'Could the candle be bigger?',
      'Yes, by a third. Shall I?',
    ]);
    expect(isNewestVersion(second, ideas)).toBe(true);
    expect(isNewestVersion(first, ideas)).toBe(false);
  });

  it('waits for an answer until Claude has answered the newest message', () => {
    expect(awaitsAnswer(idea('frog', 1))).toBe(false);
    expect(awaitsAnswer(idea('frog', 1, { chatShop: [bigger] }))).toBe(true);
    const answered = [said(5, 'Yes.', bigger.at)];
    expect(awaitsAnswer(idea('frog', 1, { chatShop: [bigger], chatClaude: answered }))).toBe(false);
    // Written while Claude was still answering the one before: not answered yet.
    const during = [bigger, said(3, 'And yellow?')];
    expect(awaitsAnswer(idea('frog', 1, { chatShop: during, chatClaude: answered }))).toBe(true);
  });

  it('looks for news only while something is on its way from Claude', () => {
    const done = { status: 'done' as const };
    expect(waitsForClaude([done], [idea('frog', 1)])).toBe(false);
    expect(waitsForClaude([done], [idea('frog', 1, { chatShop: [bigger] })])).toBe(true);
    expect(waitsForClaude([{ status: 'open' }], [])).toBe(true);
    const revised = idea('frog', 1, { status: 'revision_requested' });
    expect(waitsForClaude([done], [revised])).toBe(true);
    expect(waitsForClaude([done], [revised, idea('frog', 2)])).toBe(false);
  });

  it('answers at once, and after a failed try only every 30 minutes, at most 6 times', () => {
    const now = Date.parse('2026-12-19T12:00:00Z');
    expect(answerDue(undefined, now)).toBe(true);
    expect(answerDue({ count: 1, last: '2026-12-19T11:45:00Z' }, now)).toBe(false);
    expect(answerDue({ count: 1, last: '2026-12-19T11:30:00Z' }, now)).toBe(true);
    expect(answerDue({ count: 6, last: '2026-12-19T08:00:00Z' }, now)).toBe(false);
  });
});

describe('writing a message', () => {
  function shopWith(value: string | null) {
    const bodies: { query: string; variables: Record<string, unknown> }[] = [];
    const fetch = (_url: string, init?: RequestInit) => {
      const body = JSON.parse(
        typeof init?.body === 'string' ? init.body : '{}',
      ) as (typeof bodies)[0];
      bodies.push(body);
      const data = body.query.includes('metaobjectUpdate')
        ? { metaobjectUpdate: { metaobject: { id: 'i1' }, userErrors: [] } }
        : { metaobject: { field: value === null ? null : { value } } };
      return Promise.resolve(new Response(JSON.stringify({ data }), { status: 200 }));
    };
    return { fetch, bodies };
  }

  it("adds it to the writer's own field, after what the shop has now", async () => {
    const { fetch, bodies } = shopWith(JSON.stringify([bigger]));
    const next = said(4, ' And yellow? ');
    const all = [bigger, { ...next, text: 'And yellow?' }];
    expect(await appendMessage('i1', 'shop', next, fetch)).toEqual(all);
    expect(bodies[0]?.variables).toEqual({ id: 'i1', key: 'chat_shop' });
    expect(bodies[1]?.variables).toEqual({
      id: 'i1',
      metaobject: { fields: [{ key: 'chat_shop', value: JSON.stringify(all) }] },
    });
    const claude = shopWith(null);
    await appendMessage('i1', 'claude', said(5, 'Yes.', bigger.at), claude.fetch);
    expect(claude.bodies[0]?.variables.key).toBe('chat_claude');
  });

  it('never overwrites a field it cannot read, and refuses a full or an empty one', async () => {
    const broken = shopWith('{');
    await expect(appendMessage('i1', 'shop', bigger, broken.fetch)).rejects.toThrow('chat_shop');
    const long = Array.from({ length: 70 }, (_, n) => said(n % 60, 'x'.repeat(2000)));
    const full = shopWith(JSON.stringify(long));
    await expect(appendMessage('i1', 'shop', bigger, full.fetch)).rejects.toThrow(ChatFullError);
    const empty = shopWith(null);
    await expect(appendMessage('i1', 'shop', said(1, '  '), empty.fetch)).rejects.toThrow();
    expect([broken, full, empty].map((each) => each.bodies.length)).toEqual([1, 1, 0]);
  });
});

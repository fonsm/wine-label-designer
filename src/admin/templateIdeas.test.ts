import { describe, expect, it } from 'vitest';
import { sampleCandidate, sampleDesign } from '../studio/testing';
import { TemplateTooLargeError, type AdminBottle } from './api';
import {
  createTemplateIdea,
  createTemplateRequest,
  decideIdea,
  decisionFields,
  deleteIdea,
  ideaDetailsOf,
  ideaFamilies,
  ideaFields,
  ideaVersionsToDelete,
  listTemplateIdeas,
  markChecked,
  listTemplateRequests,
  MAX_BRIEF_LENGTH,
  MAX_IDEAS_PER_REQUEST,
  parseIdea,
  parseRequest,
  requestFields,
  setRequestStatus,
  sizeGroups,
  templateIdeasReady,
  type TemplateIdea,
  versionToRestore,
} from './templateIdeas';

type Call = { url: string; init: RequestInit | undefined };

const sent = (call: Call | undefined) =>
  JSON.parse(typeof call?.init?.body === 'string' ? call.init.body : 'null') as {
    query: string;
    variables: Record<string, unknown>;
  };

/** A fetch that answers each call with the next response, and records the calls. */
function fakeFetch(...responses: unknown[]) {
  const calls: Call[] = [];
  const fetch = (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return Promise.resolve(new Response(JSON.stringify(responses.shift()), { status: 200 }));
  };
  return { fetch, calls };
}

const definitions = {
  data: {
    metaobjectDefinitions: {
      nodes: [
        { type: 'bottle', name: 'Bottle' },
        { type: 'template_request', name: 'Template request' },
        { type: 'template_idea', name: 'Template idea' },
      ],
    },
  },
};

const BOTTLE = 'gid://shopify/Metaobject/1';
const REQUEST = 'gid://shopify/Metaobject/50';

const requestNode = (fields: Record<string, string | null> = {}) => ({
  id: REQUEST,
  handle: 'request-1',
  fields: Object.entries({
    brief: 'Weddings, playful',
    bottles: JSON.stringify([BOTTLE]),
    idea_count: '3',
    status: 'open',
    requested_at: '2026-12-17T09:00:00Z',
    note: null,
    ...fields,
  }).map(([key, value]) => ({ key, value })),
});

const details = ideaDetailsOf(sampleCandidate());
const design = sampleDesign();

const ideaNode = (fields: Record<string, string | null> = {}) => ({
  id: 'gid://shopify/Metaobject/60',
  handle: 'idea-1',
  fields: Object.entries({
    request: REQUEST,
    details: JSON.stringify(details),
    design: JSON.stringify(design),
    status: 'pending_review',
    comment: null,
    decided_at: null,
    template: null,
    ...fields,
  }).map(([key, value]) => ({ key, value })),
});

function bottle(id: string, name: string, size: [number, number] | null): AdminBottle {
  return {
    id,
    handle: name.toLowerCase(),
    name,
    shape: 'bordeaux-750',
    labelSize: size ? { widthMm: size[0], heightMm: size[1] } : null,
    templateIds: [],
    collar: false,
    collarHeightMm: null,
    collarTemplateIds: [],
    glassColor: null,
    capsuleColor: null,
  };
}

describe('a template request (the shop owner asks for label ideas for bottles)', () => {
  it('is read from its entry: brief, bottles, number of ideas, status, date and note', () => {
    expect(parseRequest(requestNode({ note: '3 ideas made' }))).toEqual({
      ok: true,
      value: {
        id: REQUEST,
        handle: 'request-1',
        brief: 'Weddings, playful',
        bottleIds: [BOTTLE],
        ideaCount: 3,
        status: 'open',
        requestedAt: '2026-12-17T09:00:00Z',
        note: '3 ideas made',
      },
    });
  });

  it("has the time the shop owner's Mac last looked, if it wrote one", () => {
    expect(parseRequest(requestNode({ checked_at: '2026-12-26T09:59:00Z' }))).toMatchObject({
      value: { checkedAt: '2026-12-26T09:59:00Z' },
    });
    // Broken or missing: as if it had never looked, which only shows a plainer line.
    expect(parseRequest(requestNode({ checked_at: 'soon' }))).toMatchObject({ ok: true });
    expect(parseRequest(requestNode({ checked_at: 'soon' }))).not.toHaveProperty('value.checkedAt');
  });

  it('writes when the Mac looked', async () => {
    const { fetch, calls } = fakeFetch({
      data: { metaobjectUpdate: { metaobject: { id: REQUEST }, userErrors: [] } },
    });
    await markChecked(REQUEST, '2026-12-26T10:00:00.000Z', fetch);
    expect(sent(calls[0]).variables).toEqual({
      id: REQUEST,
      metaobject: { fields: [{ key: 'checked_at', value: '2026-12-26T10:00:00.000Z' }] },
    });
  });

  it('is refused when a field is broken, naming the field', () => {
    const broken = (fields: Record<string, string | null>) => parseRequest(requestNode(fields));
    expect(broken({ brief: '  ' })).toEqual({ ok: false, id: REQUEST, reason: 'brief' });
    expect(broken({ bottles: '[]' })).toEqual({ ok: false, id: REQUEST, reason: 'bottles' });
    expect(broken({ idea_count: String(MAX_IDEAS_PER_REQUEST + 1) })).toMatchObject({
      reason: 'idea_count',
    });
    expect(parseRequest(requestNode({ idea_count: '10' }))).toMatchObject({ ok: true });
    expect(broken({ idea_count: '0' })).toMatchObject({ reason: 'idea_count' });
    expect(broken({ status: 'finished' })).toMatchObject({ reason: 'status' });
    expect(broken({ requested_at: 'yesterday' })).toMatchObject({ reason: 'requested_at' });
  });

  it('is written as a new, open request; a broken one is refused before it is sent', () => {
    expect(
      requestFields({
        brief: ' Weddings, playful ',
        bottleIds: [BOTTLE],
        ideaCount: 2,
        requestedAt: '2026-12-17T09:00:00Z',
      }),
    ).toEqual([
      { key: 'brief', value: 'Weddings, playful' },
      { key: 'bottles', value: JSON.stringify([BOTTLE]) },
      { key: 'idea_count', value: '2' },
      { key: 'status', value: 'open' },
      { key: 'requested_at', value: '2026-12-17T09:00:00Z' },
    ]);
    const input = {
      brief: 'x',
      bottleIds: [BOTTLE],
      ideaCount: 1,
      requestedAt: '2026-12-17T09:00:00Z',
    };
    expect(() => requestFields({ ...input, brief: 'x'.repeat(MAX_BRIEF_LENGTH + 1) })).toThrow();
    expect(() => requestFields({ ...input, bottleIds: [] })).toThrow();
    // Up to ten ideas for each label size (the owner's decision of 2026-12-18; three before).
    expect(requestFields({ ...input, ideaCount: 10 })).toContainEqual({
      key: 'idea_count',
      value: '10',
    });
    expect(() => requestFields({ ...input, ideaCount: 11 })).toThrow();
  });
});

describe('a template idea (a design Claude made for a request)', () => {
  it('is read from its entry: its details, design, status and the decision', () => {
    const parsed = parseIdea(
      ideaNode({
        status: 'approved',
        decided_at: '2026-12-18',
        template: 'gid://shopify/Metaobject/70',
      }),
    );
    expect(parsed).toEqual({
      ok: true,
      value: {
        id: 'gid://shopify/Metaobject/60',
        handle: 'idea-1',
        requestId: REQUEST,
        details,
        design,
        status: 'approved',
        comment: null,
        decidedAt: '2026-12-18',
        templateId: 'gid://shopify/Metaobject/70',
      },
    });
  });

  it('upgrades a design of an older version, as every design file', () => {
    const older = { ...design, schemaVersion: 9 };
    const parsed = parseIdea(ideaNode({ design: JSON.stringify(older) }));
    expect(parsed.ok && parsed.value.design.schemaVersion).toBe(design.schemaVersion);
  });

  it('is refused when its details, design or status are broken', () => {
    const id = 'gid://shopify/Metaobject/60';
    expect(parseIdea(ideaNode({ details: '{' }))).toEqual({ ok: false, id, reason: 'details' });
    const noTitle = JSON.stringify({ ...details, title: undefined });
    expect(parseIdea(ideaNode({ details: noTitle }))).toMatchObject({ reason: 'details' });
    expect(parseIdea(ideaNode({ design: '{"format":"other"}' }))).toMatchObject({
      reason: 'design',
    });
    expect(parseIdea(ideaNode({ status: 'maybe' }))).toMatchObject({ reason: 'status' });
    expect(parseIdea(ideaNode({ request: null }))).toMatchObject({ reason: 'request' });
  });

  it('is written waiting for review; a design over the JSON field limit is refused', () => {
    expect(ideaFields({ requestId: REQUEST, details, design })).toEqual([
      { key: 'request', value: REQUEST },
      { key: 'details', value: JSON.stringify(details) },
      { key: 'design', value: JSON.stringify(design) },
      { key: 'status', value: 'pending_review' },
    ]);
    const huge = { ...design, elements: [], note: 'x'.repeat(130_000) };
    expect(() => ideaFields({ requestId: REQUEST, details, design: huge })).toThrow(
      TemplateTooLargeError,
    );
  });

  it('records the decision; a revision says what to change, a rejection may say why', () => {
    expect(
      decisionFields({
        status: 'approved',
        comment: '',
        decidedAt: '2026-12-18',
        templateId: 'gid://shopify/Metaobject/70',
      }),
    ).toEqual([
      { key: 'status', value: 'approved' },
      { key: 'comment', value: '' },
      { key: 'decided_at', value: '2026-12-18' },
      { key: 'template', value: 'gid://shopify/Metaobject/70' },
    ]);
    expect(
      decisionFields({ status: 'rejected', comment: ' Too dark. ', decidedAt: '2026-12-18' }),
    ).toEqual([
      { key: 'status', value: 'rejected' },
      { key: 'comment', value: 'Too dark.' },
      { key: 'decided_at', value: '2026-12-18' },
    ]);
    expect(() =>
      decisionFields({ status: 'revision_requested', comment: ' ', decidedAt: '2026-12-18' }),
    ).toThrow();
    // A draft can be discarded without a reason (the project owner, 2026-12-26).
    expect(
      decisionFields({ status: 'rejected', comment: ' ', decidedAt: '2026-12-18' }),
    ).toContainEqual({ key: 'comment', value: '' });
  });
});

describe('sizeGroups (bottles of the same label size share their ideas)', () => {
  it('groups the bottles by label size, in order, and sets apart those without one', () => {
    const a = bottle('1', 'Schlegel olive', [90, 120]);
    const b = bottle('2', 'Bordeaux', [80, 110]);
    const c = bottle('3', 'Schlegel green', [90, 120]);
    const d = bottle('4', 'Champagne', null);
    expect(sizeGroups([a, b, c, d])).toEqual({
      groups: [
        { labelSize: { widthMm: 90, heightMm: 120 }, bottles: [a, c] },
        { labelSize: { widthMm: 80, heightMm: 110 }, bottles: [b] },
      ],
      withoutSize: [d],
    });
  });
});

describe("the shop's template requests and ideas (Admin API)", () => {
  it('is ready only when the shop has both definitions', async () => {
    expect(await templateIdeasReady(fakeFetch(definitions).fetch)).toBe(true);
    const onlyBottle = {
      data: { metaobjectDefinitions: { nodes: [{ type: 'bottle', name: 'Bottle' }] } },
    };
    expect(await templateIdeasReady(fakeFetch(onlyBottle).fetch)).toBe(false);
  });

  it('lists the requests, newest first, and the broken ones apart', async () => {
    const older = { ...requestNode({ requested_at: '2026-12-16T09:00:00Z' }), id: 'old' };
    const broken = { ...requestNode({ brief: '' }), id: 'broken' };
    const { fetch, calls } = fakeFetch(definitions, {
      data: { metaobjects: { nodes: [older, requestNode(), broken] } },
    });
    const { requests, broken: refused } = await listTemplateRequests(fetch);
    expect(requests.map((request) => request.id)).toEqual([REQUEST, 'old']);
    expect(refused).toEqual([{ ok: false, id: 'broken', reason: 'brief' }]);
    expect(sent(calls[1]).variables).toEqual({ type: 'template_request' });
  });

  it('creates a request and returns its id', async () => {
    const { fetch, calls } = fakeFetch(definitions, {
      data: { metaobjectCreate: { metaobject: { id: REQUEST }, userErrors: [] } },
    });
    const input = {
      brief: 'Weddings',
      bottleIds: [BOTTLE],
      ideaCount: 3,
      requestedAt: '2026-12-17T09:00:00Z',
    };
    expect(await createTemplateRequest(input, fetch)).toBe(REQUEST);
    expect(sent(calls[1]).variables).toEqual({
      metaobject: { type: 'template_request', fields: requestFields(input) },
    });
  });

  it("sets a request's status and note (Claude Code, when it starts and when it is done)", async () => {
    const { fetch, calls } = fakeFetch({
      data: { metaobjectUpdate: { metaobject: { id: REQUEST }, userErrors: [] } },
    });
    await setRequestStatus(REQUEST, 'done', '3 ideas for 90 × 120 mm', fetch);
    expect(sent(calls[0]).variables).toEqual({
      id: REQUEST,
      metaobject: {
        fields: [
          { key: 'status', value: 'done' },
          { key: 'note', value: '3 ideas for 90 × 120 mm' },
        ],
      },
    });
  });

  it('lists the ideas and the broken ones apart, and creates one', async () => {
    const { fetch, calls } = fakeFetch(
      definitions,
      { data: { metaobjects: { nodes: [ideaNode(), ideaNode({ status: '?' })] } } },
      definitions,
      { data: { metaobjectCreate: { metaobject: { id: 'new' }, userErrors: [] } } },
    );
    const { ideas, broken } = await listTemplateIdeas(fetch);
    expect(ideas).toHaveLength(1);
    expect(broken).toHaveLength(1);
    expect(sent(calls[1]).variables).toEqual({ type: 'template_idea' });
    expect(await createTemplateIdea({ requestId: REQUEST, details, design }, fetch)).toBe('new');
    expect(sent(calls[3]).variables).toEqual({
      metaobject: {
        type: 'template_idea',
        fields: ideaFields({ requestId: REQUEST, details, design }),
      },
    });
  });

  it('records a decision on the idea', async () => {
    const { fetch, calls } = fakeFetch({
      data: { metaobjectUpdate: { metaobject: { id: 'idea' }, userErrors: [] } },
    });
    const decision = { status: 'rejected' as const, comment: 'Too dark.', decidedAt: '2026-12-18' };
    await decideIdea('idea', decision, fetch);
    expect(sent(calls[0]).variables).toEqual({
      id: 'idea',
      metaobject: { fields: decisionFields(decision) },
    });
  });
});

describe('deleting a rejected idea for good', () => {
  const version = (
    entry: number,
    number: number,
    status: TemplateIdea['status'],
    other: { id?: string; requestId?: string } = {},
  ): TemplateIdea => ({
    id: `gid://shopify/Metaobject/${String(entry)}`,
    handle: `idea-${String(entry)}`,
    requestId: other.requestId ?? REQUEST,
    details: { ...details, id: other.id ?? details.id, version: number },
    design,
    status,
    comment: null,
    decidedAt: null,
    templateId: null,
  });
  const second = version(61, 2, 'rejected');
  const first = version(60, 1, 'revision_requested');
  const otherIdea = version(62, 1, 'rejected', { id: 'other' });
  const otherRequest = version(63, 1, 'rejected', { requestId: 'gid://shopify/Metaobject/51' });
  const ideas = [second, otherIdea, first, otherRequest];
  const gone = { data: { metaobjectDelete: { deletedId: 'x', userErrors: [] } } };

  it('takes its earlier versions along, the rejected one last', () => {
    // Otherwise an earlier version would come back, with its revision still to make.
    expect(ideaVersionsToDelete(second, ideas)).toEqual([first.id, second.id]);
    expect(ideaVersionsToDelete(otherIdea, ideas)).toEqual([otherIdea.id]);
  });

  it('never takes an idea that is not rejected, an approved version or a newer one', () => {
    expect(ideaVersionsToDelete(first, ideas)).toEqual([]);
    expect(ideaVersionsToDelete(version(60, 1, 'approved'), ideas)).toEqual([]);
    expect(ideaVersionsToDelete(version(60, 1, 'pending_review'), ideas)).toEqual([]);
    const approved = version(64, 1, 'approved');
    expect(ideaVersionsToDelete(second, [second, approved])).toEqual([second.id]);
    const old = version(60, 1, 'rejected');
    expect(ideaVersionsToDelete(old, [old, second])).toEqual([]);
  });

  it('keeps a version whose label is in the shop, and takes back the revision asked for', async () => {
    const live = { ...first, templateId: 'gid://shopify/Metaobject/70', comment: 'Pink cheeks' };
    const dated = { ...live, decidedAt: '2026-12-20' };
    expect(ideaVersionsToDelete(second, [second, dated])).toEqual([second.id]);
    expect(versionToRestore(second, [second, dated])).toEqual({ ...dated, status: 'approved' });
    // Otherwise the revision would count as still to make, and Claude would start again.
    const saved = { data: { metaobjectUpdate: { metaobject: { id: 'x' }, userErrors: [] } } };
    const { fetch, calls } = fakeFetch(saved, gone);
    expect(await deleteIdea(second, [second, dated], fetch)).toEqual([second.id]);
    expect(sent(calls[0]).variables).toEqual({
      id: first.id,
      metaobject: {
        fields: decisionFields({
          status: 'approved',
          comment: 'Pink cheeks',
          decidedAt: '2026-12-20',
        }),
      },
    });
    expect(sent(calls[1]).variables).toEqual({ id: second.id });
  });

  it('takes nothing back where nothing is kept, or the kept version is approved', () => {
    expect(versionToRestore(second, ideas)).toBeNull();
    const approved = { ...version(64, 1, 'approved'), templateId: 'gid://shopify/Metaobject/70' };
    expect(versionToRestore(second, [second, approved])).toBeNull();
  });

  it('deletes the entries in the shop, one after the other', async () => {
    const { fetch, calls } = fakeFetch(gone, gone);
    expect(await deleteIdea(second, ideas, fetch)).toEqual([first.id, second.id]);
    expect(calls).toHaveLength(2);
    expect(sent(calls[0]).query).toContain('metaobjectDelete');
    expect(calls.map((call) => sent(call).variables)).toEqual([
      { id: first.id },
      { id: second.id },
    ]);
  });

  it('goes on when an entry is gone already (a second try)', async () => {
    const missing = {
      data: {
        metaobjectDelete: {
          deletedId: null,
          userErrors: [{ message: 'Record not found', code: 'RECORD_NOT_FOUND' }],
        },
      },
    };
    const { fetch, calls } = fakeFetch(missing, gone);
    await deleteIdea(second, ideas, fetch);
    expect(calls).toHaveLength(2);
  });

  it('stops at an error and keeps the rejected version for another try', async () => {
    const refused = {
      data: {
        metaobjectDelete: {
          deletedId: null,
          userErrors: [{ message: 'Not allowed.', code: 'NOT_AUTHORIZED' }],
        },
      },
    };
    const { fetch, calls } = fakeFetch(refused, gone);
    await expect(deleteIdea(second, ideas, fetch)).rejects.toThrow('Not allowed.');
    expect(calls).toHaveLength(1);
    await expect(deleteIdea(second, ideas, fakeFetch({ data: {} }).fetch)).rejects.toThrow();
  });
});

describe('a request to recreate an approved idea for other bottles', () => {
  const SOURCE = 'gid://shopify/Metaobject/60';

  it('names the idea it recreates, written and read back', () => {
    const fields = requestFields({
      brief: 'Recreate "Quiet Gold"',
      bottleIds: [BOTTLE],
      ideaCount: 1,
      requestedAt: '2026-12-19T09:00:00Z',
      sourceIdeaId: SOURCE,
    });
    expect(fields).toContainEqual({ key: 'source_idea', value: SOURCE });
    expect(parseRequest({ id: REQUEST, handle: 'request-1', fields })).toMatchObject({
      ok: true,
      value: { sourceIdeaId: SOURCE, ideaCount: 1, status: 'open' },
    });
  });

  it('is refused when the idea it names is no entry', () => {
    expect(parseRequest(requestNode({ source_idea: 'the frog' }))).toEqual({
      ok: false,
      id: REQUEST,
      reason: 'source_idea',
    });
  });

  it('puts an idea, its versions and everything recreated from it in one family', () => {
    const read = (id: string, name: string, requestId: string) => {
      const parsed = parseIdea({
        ...ideaNode({
          request: requestId,
          details: JSON.stringify(ideaDetailsOf(sampleCandidate({ id: name }))),
        }),
        id,
      });
      if (!parsed.ok) throw new Error(parsed.reason);
      return parsed.value;
    };
    const asked = (id: string, source: string | null) => {
      const parsed = parseRequest({ ...requestNode({ source_idea: source }), id });
      if (!parsed.ok) throw new Error(parsed.reason);
      return parsed.value;
    };
    const gid = (n: number) => `gid://shopify/Metaobject/${String(n)}`;
    const families = ideaFamilies(
      [asked(gid(1), null), asked(gid(2), gid(10)), asked(gid(3), gid(12))],
      [
        read(gid(10), 'frog', gid(1)),
        read(gid(11), 'tiles', gid(1)),
        read(gid(12), 'frog-champagne', gid(2)),
        // Recreated from a recreated idea: still the frog.
        read(gid(13), 'frog-magnum', gid(3)),
      ],
    );
    expect([10, 11, 12, 13].map((n) => families.get(gid(n)))).toEqual([
      'frog',
      'tiles',
      'frog',
      'frog',
    ]);
  });
});

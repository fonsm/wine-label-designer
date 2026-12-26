import { describe, expect, it } from 'vitest';
import type { AdminBottle, AdminTemplate } from '../admin/api';
import { ideaDetailsOf, type TemplateIdea, type TemplateRequest } from '../admin/templateIdeas';
import type { TemplateSales } from '../admin/ranking';
import {
  buildInbox,
  chatThreads,
  expectedSize,
  finishedRequests,
  ideaOthers,
  inboxSummary,
  newWork,
  pushPlan,
  readLocalIdea,
  relatedIds,
  checksDue,
  requestNote,
  type LocalIdea,
} from './shopInbox';
import { sampleCandidate, sampleDesign } from './testing';

function bottle(
  id: string,
  name: string,
  size: [number, number] | null,
  templateIds: string[] = [],
): AdminBottle {
  return {
    id,
    handle: name.toLowerCase(),
    name,
    shape: 'schlegel-750',
    labelSize: size ? { widthMm: size[0], heightMm: size[1] } : null,
    templateIds,
    collar: false,
    collarHeightMm: null,
    collarTemplateIds: [],
    glassColor: null,
    capsuleColor: null,
  };
}

function request(id: string, overrides: Partial<TemplateRequest> = {}): TemplateRequest {
  return {
    id,
    handle: `request-${id}`,
    brief: 'Weddings, playful',
    bottleIds: ['b1', 'b2', 'b3'],
    ideaCount: 2,
    status: 'open',
    requestedAt: '2026-12-17T09:00:00Z',
    note: null,
    ...overrides,
  };
}

function idea(
  entryId: string,
  id: string,
  version: number,
  overrides: Partial<TemplateIdea> = {},
): TemplateIdea {
  return {
    id: entryId,
    handle: entryId,
    requestId: 'r1',
    details: ideaDetailsOf(sampleCandidate({ id, version })),
    design: { ...sampleDesign(), templateId: id },
    status: 'pending_review',
    comment: null,
    decidedAt: null,
    templateId: null,
    ...overrides,
  };
}

const bottles = [
  {
    ...bottle('b1', 'Schlegel olive', [90, 120], ['t1']),
    glassColor: '#3b4a2f',
    capsuleColor: '#c9a84c',
  },
  bottle('b2', 'Bordeaux', [80, 110]),
  bottle('b3', 'Champagne', null),
];
const template: AdminTemplate = {
  id: 't1',
  handle: 'gold-classic',
  name: 'Gold classic',
  design: sampleDesign(),
};
const sales: TemplateSales[] = [
  { id: 't1', handle: 'gold-classic', name: 'Gold classic', timesSold: 7, lastSold: '2026-12-10' },
];

describe('buildInbox (what Claude Code reads before it designs)', () => {
  const inbox = buildInbox({
    pulledAt: '2026-12-17T10:00:00Z',
    requests: [
      request('r1'),
      request('r2', { status: 'done' }),
      request('r3', { status: 'done', handle: 'request-r3' }),
      // Its handle becomes a folder name: only letters, digits, "-" and "_".
      request('r4', { handle: '../elsewhere' }),
    ],
    ideas: [
      idea('i1', 'quiet-gold', 1, { status: 'revision_requested', comment: 'Bigger name.' }),
      idea('i2', 'botanical', 1, { requestId: 'r3', status: 'rejected', comment: 'Too dark.' }),
      idea('i3', 'botanical', 1, { requestId: 'r2', status: 'revision_requested' }),
      idea('i4', 'botanical', 2, { requestId: 'r2' }),
    ],
    broken: [{ ok: false, id: 'x', reason: 'design' }],
    bottles,
    templates: [template],
    sales,
  });

  it('lists the open requests with their bottles (shape, colours) by label size, and those without one', () => {
    const [first] = inbox.requests;
    expect(first).toMatchObject({
      id: 'r1',
      brief: 'Weddings, playful',
      ideaCount: 2,
      status: 'open',
      sizes: [
        {
          labelSize: { widthMm: 90, heightMm: 120 },
          bottles: [
            {
              id: 'b1',
              name: 'Schlegel olive',
              shape: 'schlegel-750',
              glassColor: '#3b4a2f',
              capsuleColor: '#c9a84c',
            },
          ],
        },
        {
          labelSize: { widthMm: 80, heightMm: 110 },
          bottles: [
            {
              id: 'b2',
              name: 'Bordeaux',
              shape: 'schlegel-750',
              glassColor: null,
              capsuleColor: null,
            },
          ],
        },
      ],
      withoutSize: ['Champagne'],
    });
  });

  it('asks for the revisions not yet made, with their request (even a finished one)', () => {
    expect(inbox.revisions).toEqual(['i1']);
    // i3's revision exists already (i4, version 2); r2 has nothing left to do.
    expect(inbox.requests.map((each) => each.id)).toEqual(['r1']);
  });

  it("keeps every earlier idea with the shop owner's decision", () => {
    expect(inbox.ideas.map((each) => [each.entryId, each.status, each.comment])).toEqual([
      ['i1', 'revision_requested', 'Bigger name.'],
      ['i2', 'rejected', 'Too dark.'],
      ['i3', 'revision_requested', null],
      ['i4', 'pending_review', null],
    ]);
    expect(inbox.ideas[0]).toMatchObject({
      id: 'quiet-gold',
      version: 1,
      requestHandle: 'request-r1',
      title: { de: 'Stilles Gold', en: 'Quiet Gold' },
      labelSize: { widthMm: 90, heightMm: 120 },
    });
  });

  it("lists the shop's templates with their sales and bottles, and the broken entries", () => {
    expect(inbox.templates).toEqual([
      {
        handle: 'gold-classic',
        name: 'Gold classic',
        labelSize: { widthMm: 90, heightMm: 120 },
        timesSold: 7,
        lastSold: '2026-12-10',
        bottles: ['Schlegel olive'],
        design: sampleDesign(),
      },
    ]);
    expect(inbox.broken).toEqual([
      { id: 'x', reason: 'design' },
      { id: 'r4', reason: 'handle' },
    ]);
  });
});

describe('expectedSize (the label size an idea for a request must have)', () => {
  const inbox = buildInbox({
    pulledAt: '2026-12-17T10:00:00Z',
    requests: [request('r1')],
    ideas: [],
    broken: [],
    bottles,
    templates: [],
    sales: [],
  });
  const [first] = inbox.requests;

  it("is the design's own size when one of the request's bottles has it", () => {
    const small = { ...sampleDesign(), labelSize: { widthMm: 80, heightMm: 110 } };
    expect(first && expectedSize(small, first)).toEqual({ widthMm: 80, heightMm: 110 });
  });

  it("is otherwise the request's first size, so the size check fails", () => {
    const other = { ...sampleDesign(), labelSize: { widthMm: 70, heightMm: 100 } };
    expect(first && expectedSize(other, first)).toEqual({ widthMm: 90, heightMm: 120 });
  });
});

describe('pushPlan (which checked ideas go to the shop)', () => {
  const inbox = buildInbox({
    pulledAt: '2026-12-17T10:00:00Z',
    // One idea for 90 × 120 mm is in the shop already (i1), and counts.
    requests: [request('r1', { ideaCount: 2 })],
    ideas: [idea('i1', 'quiet-gold', 1, { status: 'revision_requested', comment: 'Bigger.' })],
    broken: [],
    bottles,
    templates: [],
    sales: [],
  });

  const local = (
    dir: string,
    id: string,
    version: number,
    overrides: Partial<LocalIdea> = {},
  ): LocalIdea => ({
    dir,
    requestHandle: 'request-r1',
    candidate: sampleCandidate({ id, version }),
    design: { ...sampleDesign(), templateId: id },
    passed: true,
    pushed: false,
    ...overrides,
  });

  it('sends ideas that passed, at a size of the request, up to the number asked for', () => {
    const plan = pushPlan(
      [
        local('a', 'botanical', 1),
        local('b', 'second', 1),
        local('c', 'small', 1, {
          design: {
            ...sampleDesign(),
            templateId: 'small',
            labelSize: { widthMm: 80, heightMm: 110 },
          },
        }),
        local('d', 'failing', 1, { passed: false }),
        local('e', 'odd-size', 1, {
          design: {
            ...sampleDesign(),
            templateId: 'odd-size',
            labelSize: { widthMm: 70, heightMm: 70 },
          },
        }),
        local('f', 'quiet-gold', 2),
        local('g', 'never-asked', 2),
        local('h', 'done-before', 1, { pushed: true }),
        local('i', 'stray', 1, { requestHandle: 'request-unknown' }),
        local('j', 'quiet-gold', 1),
      ],
      inbox,
    );
    expect(plan.push.map((each) => each.dir)).toEqual(['a', 'c', 'f']);
    expect(plan.push[0]).toMatchObject({ requestId: 'r1', details: { id: 'botanical' } });
    expect(plan.refused).toEqual([
      { dir: 'b', reason: 'more ideas than asked for (2 for 90 × 120 mm)' },
      { dir: 'd', reason: 'its checks did not pass (run "npm run studio:shop check")' },
      { dir: 'e', reason: 'none of its bottles has a label of 70 × 70 mm' },
      { dir: 'g', reason: 'no revision of version 1 was asked for' },
      {
        dir: 'i',
        reason: 'its request "request-unknown" is not open (run "npm run studio:shop pull")',
      },
      {
        dir: 'j',
        reason: 'an idea "quiet-gold" is in the shop already: a new idea needs a new id',
      },
    ]);
  });
});

describe('finishedRequests (the requests a push finishes, with the note for the shop owner)', () => {
  it('finishes each open request that got ideas, counting all its ideas by label size', () => {
    const inbox = buildInbox({
      pulledAt: '2026-12-17T10:00:00Z',
      requests: [request('r1', { status: 'working' }), request('r2')],
      ideas: [idea('i1', 'quiet-gold', 1, { status: 'revision_requested', comment: 'Bigger.' })],
      broken: [],
      bottles,
      templates: [],
      sales: [],
    });
    const small = { ...sampleDesign(), labelSize: { widthMm: 80, heightMm: 110 } };
    const sent = [
      {
        requestId: 'r1',
        details: ideaDetailsOf(sampleCandidate({ id: 'botanical', version: 1 })),
        design: small,
      },
      // A revision is the same idea: counted once.
      {
        requestId: 'r1',
        details: ideaDetailsOf(sampleCandidate({ id: 'quiet-gold', version: 2 })),
        design: sampleDesign(),
      },
    ];
    expect(finishedRequests(inbox, sent)).toEqual([
      { id: 'r1', note: '1 idea for 90 × 120 mm, 1 idea for 80 × 110 mm.' },
    ]);
  });

  it('names the label sizes that got no idea, so the shop owner can ask again', () => {
    const inbox = buildInbox({
      pulledAt: '2026-12-17T10:00:00Z',
      requests: [request('r1', { status: 'working' })],
      ideas: [],
      broken: [],
      bottles,
      templates: [],
      sales: [],
    });
    const sent = [
      {
        requestId: 'r1',
        details: ideaDetailsOf(sampleCandidate({ id: 'botanical', version: 1 })),
        design: sampleDesign(),
      },
    ];
    expect(finishedRequests(inbox, sent)).toEqual([
      { id: 'r1', note: '1 idea for 90 × 120 mm; none for 80 × 110 mm.' },
    ]);
  });
});

describe('readLocalIdea (one version folder of an idea Claude Code made)', () => {
  const dir = 'design-studio/shop/ideas/request-r1/quiet-gold/v1';
  const folder = (overrides: Record<string, unknown> = {}) => ({
    dir,
    requestHandle: 'request-r1',
    design: { ...sampleDesign(), templateId: 'quiet-gold' } as unknown,
    candidate: sampleCandidate({ id: 'quiet-gold', version: 1 }) as unknown,
    report: { checksum: 'abc', passed: true, issues: [] } as unknown,
    pushed: false,
    ...overrides,
  });

  it('has passed only with a passing report for exactly this design', () => {
    expect(readLocalIdea(folder(), 'abc')).toMatchObject({
      ok: true,
      idea: {
        dir,
        passed: true,
        candidate: { id: 'quiet-gold' },
        design: { templateId: 'quiet-gold' },
      },
    });
    expect(readLocalIdea(folder(), 'changed since')).toMatchObject({ idea: { passed: false } });
    expect(readLocalIdea(folder({ report: null }), 'abc')).toMatchObject({
      idea: { passed: false },
    });
  });

  it("refuses broken files, and an id or version that is not its folder's", () => {
    const refused = (overrides: Record<string, unknown>) => readLocalIdea(folder(overrides), 'abc');
    expect(refused({ candidate: { id: 'quiet-gold' } })).toEqual({
      ok: false,
      dir,
      reason: expect.stringMatching(/^candidate\.json: /) as unknown,
    });
    expect(refused({ design: { format: 'something else' } })).toMatchObject({
      ok: false,
      reason: expect.stringMatching(/^design\.json: /) as unknown,
    });
    expect(refused({ candidate: sampleCandidate({ id: 'other', version: 1 }) })).toMatchObject({
      reason: 'its id "other" is not its folder\'s ("quiet-gold")',
    });
    expect(refused({ candidate: sampleCandidate({ id: 'quiet-gold', version: 2 }) })).toMatchObject(
      { reason: "its version 2 is not its folder's (v1)" },
    );
  });
});

describe('ideaOthers (what a new idea must not copy, besides the built-in templates)', () => {
  it("is the shop's templates, the ideas in the shop and the other local ideas", () => {
    const inbox = buildInbox({
      pulledAt: '2026-12-17T10:00:00Z',
      requests: [],
      ideas: [idea('i1', 'quiet-gold', 1), idea('i2', 'quiet-gold', 2)],
      broken: [],
      bottles,
      templates: [template, { ...template, id: 't2', handle: 'broken', design: {} }],
      sales: [],
    });
    const mine = {
      dir: 'x',
      requestHandle: 'request-r1',
      candidate: sampleCandidate({ id: 'botanical', version: 1 }),
      design: { ...sampleDesign(), templateId: 'botanical' },
      passed: false,
      pushed: false,
    };
    expect(ideaOthers(inbox, [mine]).map((each) => each.id)).toEqual([
      // Shop templates by their handle, kept apart from idea ids.
      'shop-template:gold-classic',
      'quiet-gold',
      'quiet-gold',
      'botanical',
    ]);
  });
});

describe('requestNote (what the shop owner reads under a finished request)', () => {
  it('counts the ideas by label size', () => {
    const small = { ...sampleDesign(), labelSize: { widthMm: 80, heightMm: 110 } };
    expect(requestNote([sampleDesign(), sampleDesign(), small])).toBe(
      '2 ideas for 90 × 120 mm, 1 idea for 80 × 110 mm.',
    );
    expect(requestNote([])).toBe('No ideas passed the checks this time.');
  });
});

describe('inboxSummary (what "npm run studio:shop pull" tells Claude Code)', () => {
  it('names each request, its bottles by label size, the folders and the revisions asked for', () => {
    const inbox = buildInbox({
      pulledAt: '2026-12-17T10:00:00Z',
      requests: [request('r1', { status: 'working' })],
      ideas: [
        idea('i1', 'quiet-gold', 1, { status: 'revision_requested', comment: 'Bigger name.' }),
      ],
      broken: [],
      bottles,
      templates: [template],
      sales,
    });
    expect(inboxSummary(inbox)).toBe(
      [
        'request-r1 (working, requested 2026-12-17)',
        '  Brief: Weddings, playful',
        '  2 ideas for each label size:',
        '    90 × 120 mm: Schlegel olive (schlegel-750, glass #3b4a2f, capsule #c9a84c)',
        '    80 × 110 mm: Bordeaux (schlegel-750)',
        '  Without a label size, no ideas: Champagne',
        '  New ideas: design-studio/shop/ideas/request-r1/<id>/v1/',
        '',
        'Revisions asked for:',
        '  quiet-gold v1 ("Quiet Gold", 90 × 120 mm): "Bigger name."',
        '    -> design-studio/shop/ideas/request-r1/quiet-gold/v2/',
        '',
        "The shop: 1 label template, 1 earlier idea with the shop owner's decisions, 0 broken entries.",
      ].join('\n'),
    );
  });

  it('says when there is nothing to do', () => {
    const empty = buildInbox({
      pulledAt: '2026-12-17T10:00:00Z',
      requests: [],
      ideas: [],
      broken: [],
      bottles: [],
      templates: [],
      sales: [],
    });
    expect(inboxSummary(empty)).toBe(
      [
        'No open requests and no revisions: nothing to do.',
        '',
        "The shop: 0 label templates, 0 earlier ideas with the shop owner's decisions, 0 broken entries.",
      ].join('\n'),
    );
  });
});

describe('recreating an approved idea for other bottles', () => {
  const build = (requests: TemplateRequest[]) =>
    buildInbox({
      pulledAt: '2026-12-19T10:00:00Z',
      requests,
      ideas: [
        idea('i1', 'frog', 1, { status: 'approved', templateId: 't1' }),
        idea('i2', 'tiles', 1),
        idea('i3', 'frog-champagne', 1, { requestId: 'r0' }),
      ],
      broken: [],
      bottles,
      templates: [template],
      sales,
    });
  const asked = request('r2', { bottleIds: ['b2'], ideaCount: 1, sourceIdeaId: 'i1' });
  const inbox = build([
    request('r1', { status: 'done' }),
    request('r0', { status: 'done', sourceIdeaId: 'i1' }),
    asked,
  ]);

  it('gives Claude Code the design to recreate, and says so in the summary', () => {
    expect(inbox.requests[0]?.recreates).toMatchObject({
      entryId: 'i1',
      id: 'frog',
      labelSize: { widthMm: 90, heightMm: 120 },
      design: { templateId: 'frog' },
    });
    expect(inboxSummary(inbox)).toContain(
      '  Recreate the approved idea "Quiet Gold" (frog v1, 90 × 120 mm): the same design, laid out again for each label size below (its design: "recreates" in the inbox)',
    );
  });

  it('leaves out a request whose idea is gone, as broken', () => {
    const gone = build([{ ...asked, sourceIdeaId: 'deleted' }]);
    expect(gone.requests).toEqual([]);
    expect(gone.broken).toEqual([{ id: 'r2', reason: 'source_idea' }]);
  });

  it('may look like its own family and their templates, and the other sizes made with it', () => {
    const local = (handle: string, id: string): LocalIdea => ({
      dir: `ideas/${handle}/${id}/v1`,
      requestHandle: handle,
      candidate: sampleCandidate({ id }),
      design: { ...sampleDesign(), templateId: id },
      passed: true,
      pushed: false,
    });
    const mine = local('request-r2', 'frog-bordeaux');
    const all = [mine, local('request-r2', 'frog-magnum'), local('request-r9', 'penguin')];
    expect(relatedIds(inbox, all, mine)).toEqual([
      'frog',
      'shop-template:gold-classic',
      'frog-champagne',
      'frog-bordeaux',
      'frog-magnum',
    ]);
    const fresh = local('request-r9', 'penguin');
    expect(relatedIds(inbox, all, fresh)).toEqual([]);
  });
});

describe('a new version of an approved idea', () => {
  const frog = { ...template, design: { ...sampleDesign(), templateId: 'frog' } };
  const inbox = buildInbox({
    pulledAt: '2026-12-20T10:00:00Z',
    requests: [request('r1', { status: 'done' })],
    ideas: [
      idea('i1', 'frog', 1, {
        requestId: 'r1',
        status: 'revision_requested',
        comment: 'Pink cheeks, please.',
        templateId: frog.id,
      }),
    ],
    broken: [],
    bottles,
    templates: [frog],
    sales,
  });
  const local = (id: string, version: number): LocalIdea => ({
    dir: `ideas/request-r1/${id}/v${String(version)}`,
    requestHandle: 'request-r1',
    candidate: sampleCandidate({ id, version }),
    design: { ...sampleDesign(), templateId: id },
    passed: true,
    pushed: false,
  });

  it('is asked for and sent like any other revision', () => {
    expect(inbox.revisions).toEqual(['i1']);
    expect(pushPlan([local('frog', 2)], inbox).push).toHaveLength(1);
  });

  it('may look like the label it improves; a new idea may not', () => {
    expect(relatedIds(inbox, [], local('frog', 2))).toEqual(['shop-template:gold-classic']);
    expect(relatedIds(inbox, [], local('frog', 1))).toEqual([]);
    expect(relatedIds(inbox, [], local('penguin', 2))).toEqual([]);
  });

  it('starts from the label in the shop, which the owner may have changed', () => {
    expect(inboxSummary(inbox)).toContain(
      'is in the shop as "gold-classic": start from that design ("templates" in the inbox)',
    );
  });
});

describe('checksDue (where the Mac writes that it looked, for the admin page)', () => {
  const now = Date.parse('2026-12-26T10:00:00Z');
  const asked = { at: '2026-12-26T09:00:00.000Z', text: 'Gold?' };
  it('is each request with work for Claude, at most every five minutes', () => {
    const requests = [
      request('r1', { status: 'open' }),
      request('r2', { status: 'working', checkedAt: '2026-12-26T09:58:00Z' }),
      request('r3', { status: 'working', checkedAt: '2026-12-26T09:54:00Z' }),
      request('r4', { status: 'done' }),
      request('r5', { status: 'done' }),
      request('r6', { status: 'done' }),
    ];
    const ideas = [
      idea('i1', 'frog', 1, { requestId: 'r4', status: 'revision_requested' }),
      idea('i2', 'owl', 1, { requestId: 'r5', chatShop: [asked] }),
      idea('i3', 'cat', 1, { requestId: 'r6', status: 'approved' }),
    ];
    expect(checksDue(requests, ideas, now)).toEqual(['r1', 'r3', 'r4', 'r5']);
  });
});

describe('newWork (what the Mac starts right away, without waiting for the morning)', () => {
  const inbox = buildInbox({
    pulledAt: '2026-12-19T10:00:00Z',
    requests: [
      request('r1'),
      request('r2', { status: 'working' }),
      request('r3', { status: 'done' }),
    ],
    ideas: [
      idea('i1', 'quiet-gold', 1, { requestId: 'r3', status: 'revision_requested' }),
      idea('i2', 'botanical', 1, { requestId: 'r3', status: 'revision_requested' }),
    ],
    broken: [],
    bottles,
    templates: [],
    sales: [],
  });

  it('is the open requests and the revisions not taken before; a started request is not new', () => {
    expect(newWork(inbox, [])).toEqual({ requests: ['r1'], revisions: ['i1', 'i2'] });
    expect(newWork(inbox, ['i1'])).toEqual({ requests: ['r1'], revisions: ['i2'] });
  });
});

describe('the conversation about an idea, for Claude Code', () => {
  const asked = { at: '2026-12-19T10:00:00.000Z', text: 'Could the candle be bigger?' };
  const inbox = buildInbox({
    pulledAt: '2026-12-19T11:00:00Z',
    requests: [request('r1')],
    ideas: [
      idea('i1', 'frog', 1, {
        status: 'revision_requested',
        comment: 'Yes, do that.',
        chatShop: [asked],
        chatClaude: [{ at: '2026-12-19T10:01:00.000Z', text: 'By a third?', to: asked.at }],
      }),
    ],
    broken: [],
    bottles,
    templates: [],
    sales: [],
  });

  it('comes with the idea, and the summary says to read it before a revision', () => {
    expect(inbox.ideas[0]?.conversation?.map((each) => [each.from, each.text])).toEqual([
      ['shop', 'Could the candle be bigger?'],
      ['claude', 'By a third?'],
    ]);
    expect(inboxSummary(inbox)).toContain(
      '    Follow its whole conversation, not only this comment: "conversation" of the idea in the inbox (2 messages)',
    );
  });

  it('gives the threads that wait for an answer, with what is needed to answer', () => {
    const waiting = idea('i2', 'tiles', 1, { chatShop: [asked] });
    const threads = chatThreads([request('r1')], [waiting, idea('i3', 'frog', 1)]);
    expect(threads).toHaveLength(1);
    expect(threads[0]).toMatchObject({
      entryId: 'i2',
      id: 'tiles',
      version: 1,
      answerTo: asked.at,
      status: 'pending_review',
      requestHandle: 'request-r1',
      brief: 'Weddings, playful',
      conversation: [{ from: 'shop', text: 'Could the candle be bigger?' }],
      design: { templateId: 'tiles' },
    });
  });
});

import { describe, expect, it } from 'vitest';
import { sampleCandidate, sampleDesign } from '../studio/testing';
import type { AdminBottle } from './api';
import {
  earlierVersions,
  ideaTexts,
  inboxSections,
  lastChecked,
  macState,
  requestProgress,
  sizeCount,
} from './ideaInbox';
import { ideaDetailsOf, type TemplateIdea, type TemplateRequest } from './templateIdeas';

function request(id: string, overrides: Partial<TemplateRequest> = {}): TemplateRequest {
  return {
    id,
    handle: id,
    brief: 'Weddings',
    bottleIds: ['b1'],
    ideaCount: 2,
    status: 'done',
    requestedAt: '2026-12-17T09:00:00Z',
    note: null,
    ...overrides,
  };
}

function idea(
  entry: string,
  id: string,
  version: number,
  overrides: Partial<TemplateIdea> = {},
): TemplateIdea {
  return {
    id: entry,
    handle: entry,
    requestId: 'r1',
    details: ideaDetailsOf(sampleCandidate({ id, version })),
    design: sampleDesign(),
    status: 'pending_review',
    comment: null,
    decidedAt: null,
    templateId: null,
    ...overrides,
  };
}

function bottle(id: string, size: [number, number] | null): AdminBottle {
  return {
    id,
    handle: id,
    name: id,
    shape: 'schlegel-750',
    labelSize: size ? { widthMm: size[0], heightMm: size[1] } : null,
    templateIds: [],
    collar: false,
    collarHeightMm: null,
    collarTemplateIds: [],
    glassColor: null,
    capsuleColor: null,
  };
}

const ids = (list: readonly { id: string }[]) => list.map((each) => each.id);

describe('inboxSections (what the "Drafts" tab shows where)', () => {
  const asked = { at: '2026-12-20T10:00:00.000Z', text: 'Gold?' };
  const ideas = [
    idea('frog1', 'frog', 1, { status: 'revision_requested', templateId: 't1' }),
    idea('frog2', 'frog', 2),
    idea('gold1', 'gold', 1, { status: 'approved', templateId: 't2' }),
    idea('cat1', 'cat', 1, { status: 'rejected' }),
    idea('owl1', 'owl', 1, { status: 'revision_requested' }),
    idea('fox1', 'fox', 1, { status: 'approved', templateId: 't3', chatShop: [asked] }),
  ];
  const sections = inboxSections([request('r1'), request('r2', { status: 'open' })], ideas);

  it('to review: the newest version of each design that waits for the shop owner', () => {
    expect(ids(sections.toReview)).toEqual(['frog2']);
  });

  it('with Claude: open requests, revisions on their way and unanswered questions', () => {
    expect(
      sections.withClaude.map((task) =>
        task.kind === 'request' ? `request ${task.request.id}` : `${task.kind} ${task.idea.id}`,
      ),
    ).toEqual(['request r2', 'revision owl1', 'question fox1']);
  });

  it('in the shop: the newest approved version; discarded: designs whose newest is rejected', () => {
    expect(ids(sections.approved)).toEqual(['gold1', 'fox1']);
    expect(ids(sections.rejected)).toEqual(['cat1']);
  });

  it('a design whose new version was rejected stays in the shop with its approved one', () => {
    const kept = inboxSections(
      [request('r1')],
      [
        idea('a1', 'a', 1, { status: 'approved', templateId: 't1' }),
        idea('a2', 'a', 2, { status: 'rejected' }),
      ],
    );
    expect(ids(kept.approved)).toEqual(['a1']);
    expect(ids(kept.rejected)).toEqual(['a2']);
  });
});

describe("requestProgress (a request's steps: sent, Claude at work, drafts ready)", () => {
  const bottles = [bottle('b1', [90, 120]), bottle('b2', [80, 110])];
  const both = request('r1', { bottleIds: ['b1', 'b2'] });

  it('is sent, then at work, then ready with its drafts', () => {
    expect(requestProgress({ ...both, status: 'open' }, [], bottles).step).toBe('sent');
    expect(requestProgress({ ...both, status: 'working' }, [], bottles).step).toBe('working');
    const ready = requestProgress(both, [idea('a1', 'a', 1), idea('b1', 'b', 1)], bottles);
    expect(ready).toMatchObject({ step: 'ready', drafts: 2 });
  });

  it('counts each design once, and names the label sizes that got none', () => {
    const progress = requestProgress(both, [idea('a1', 'a', 1), idea('a2', 'a', 2)], bottles);
    expect(progress.drafts).toBe(1);
    expect(progress.missing).toEqual([{ widthMm: 80, heightMm: 110 }]);
  });
});

describe("lastChecked and macState (whether the shop owner's Mac is looking)", () => {
  const now = Date.parse('2026-12-26T10:00:00Z');
  it('is the newest check of any request', () => {
    expect(
      lastChecked([
        request('a', { checkedAt: '2026-12-26T09:58:00Z' }),
        request('b', { checkedAt: '2026-12-26T09:59:00Z' }),
        request('c'),
      ]),
    ).toBe('2026-12-26T09:59:00Z');
    expect(lastChecked([request('c')])).toBeNull();
  });

  it('is recent within ten minutes, away after that, unknown without a check', () => {
    expect(macState('2026-12-26T09:51:00Z', now)).toBe('recent');
    expect(macState('2026-12-26T09:49:00Z', now)).toBe('away');
    expect(macState(null, now)).toBe('unknown');
  });
});

describe('ideaTexts (the description in the page language)', () => {
  const details = ideaDetailsOf(
    sampleCandidate({
      de: { description: 'Ein goldener Rahmen.', rationale: 'Wirkt edel.' },
    }),
  );
  it('is German on a German page if Claude wrote it, English otherwise', () => {
    expect(ideaTexts(details, 'de')).toEqual({
      description: 'Ein goldener Rahmen.',
      rationale: 'Wirkt edel.',
    });
    expect(ideaTexts(details, 'en').description).toBe('A centred label with a thin gold frame.');
    expect(ideaTexts(ideaDetailsOf(sampleCandidate()), 'de').description).toBe(
      'A centred label with a thin gold frame.',
    );
  });
});

describe('earlierVersions and sizeCount', () => {
  it('lists the earlier versions of a design, newest first', () => {
    const all = [idea('a1', 'a', 1), idea('a3', 'a', 3), idea('a2', 'a', 2), idea('b1', 'b', 1)];
    expect(ids(earlierVersions(all[1] as TemplateIdea, all))).toEqual(['a2', 'a1']);
  });

  it('counts the label sizes among chosen bottles: each gets its own drafts', () => {
    expect(
      sizeCount([bottle('a', [90, 120]), bottle('b', [90, 120]), bottle('c', [80, 110])]),
    ).toBe(2);
    expect(sizeCount([bottle('d', null)])).toBe(0);
  });
});

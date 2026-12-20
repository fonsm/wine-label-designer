import { describe, expect, it } from 'vitest';
import { sampleCandidate, sampleDesign } from '../studio/testing';
import type { AdminBottle } from './api';
import {
  currentTemplate,
  ideaBottles,
  ideaTitle,
  issueLabelKey,
  localDate,
  recreateBottles,
  similarityOthers,
  requestGroup,
  requestIdeas,
  requestsForBottle,
  sizeText,
  waitingIdeas,
} from './ideaReview';
import { ideaDetailsOf, type TemplateIdea, type TemplateRequest } from './templateIdeas';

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

function request(id: string, bottleIds: string[]): TemplateRequest {
  return {
    id,
    handle: id,
    brief: 'Weddings',
    bottleIds,
    ideaCount: 3,
    status: 'done',
    requestedAt: '2026-12-17T09:00:00Z',
    note: null,
  };
}

function idea(
  id: string,
  ideaId: string,
  version: number,
  overrides: Partial<TemplateIdea> = {},
): TemplateIdea {
  return {
    id,
    handle: id,
    requestId: 'r1',
    details: ideaDetailsOf(sampleCandidate({ id: ideaId, version })),
    design: sampleDesign(),
    status: 'pending_review',
    comment: null,
    decidedAt: null,
    templateId: null,
    ...overrides,
  };
}

const olive = bottle('1', 'Schlegel olive', [90, 120]);
const bordeaux = bottle('2', 'Bordeaux', [80, 110]);
const green = bottle('3', 'Schlegel green', [90, 120]);
const champagne = bottle('4', 'Champagne', null);

describe('ideaBottles (where an idea can go: bottles of exactly its label size)', () => {
  it('offers the requested bottles of its size first, then the other bottles of that size', () => {
    const choices = ideaBottles(idea('a', 'quiet-gold', 1), request('r1', ['3']), [
      olive,
      bordeaux,
      green,
      champagne,
    ]);
    expect(choices.fitting).toEqual([
      { bottle: green, requested: true },
      { bottle: olive, requested: false },
    ]);
    expect(choices.resized).toEqual([]);
  });

  it('names the requested bottles whose label size changed since, or was removed', () => {
    const now = { ...olive, labelSize: { widthMm: 85, heightMm: 115 } };
    const choices = ideaBottles(idea('a', 'quiet-gold', 1), request('r1', ['1', '4']), [
      now,
      champagne,
    ]);
    expect(choices.fitting).toEqual([]);
    expect(choices.resized).toEqual([now, champagne]);
  });
});

describe('ideaTitle', () => {
  it('is the German title in German, the English one otherwise', () => {
    const details = ideaDetailsOf(sampleCandidate());
    expect(ideaTitle(details, 'de')).toBe('Stilles Gold');
    expect(ideaTitle(details, 'de-AT')).toBe('Stilles Gold');
    expect(ideaTitle(details, 'en')).toBe('Quiet Gold');
    expect(ideaTitle(details, 'fr')).toBe('Quiet Gold');
  });
});

describe("a request's ideas", () => {
  const ideas = [
    idea('x', 'other', 1, { requestId: 'r2' }),
    idea('b1', 'botanical', 1, { status: 'revision_requested' }),
    idea('a', 'quiet-gold', 1),
    idea('b2', 'botanical', 2),
  ];

  it('lists its ideas by name, the newest version of each first', () => {
    expect(requestIdeas(request('r1', ['1']), ideas).map((each) => each.id)).toEqual([
      'b2',
      'b1',
      'a',
    ]);
  });

  it('counts the ideas waiting for review', () => {
    expect(waitingIdeas(ideas)).toBe(3);
  });

  it('keeps only the requests for a bottle, or all of them without one', () => {
    const requests = [request('r1', ['1', '3']), request('r2', ['2'])];
    expect(requestsForBottle(requests, '3').map((each) => each.id)).toEqual(['r1']);
    expect(requestsForBottle(requests, null)).toEqual(requests);
  });
});

describe('what the page writes', () => {
  it('writes a label size in millimetres', () => {
    expect(sizeText({ widthMm: 90, heightMm: 120 })).toBe('90 × 120 mm');
    expect(sizeText({ widthMm: 82.5, heightMm: 110 })).toBe('82.5 × 110 mm');
  });

  it("names each check's problem in plain words, and any other one as such", () => {
    expect(issueLabelKey('font-size')).toBe('admin:ideaIssueFontSize');
    expect(issueLabelKey('near-duplicate')).toBe('admin:ideaIssueNearDuplicate');
    expect(issueLabelKey('text-fit')).toBe('admin:ideaIssueTextFit');
    expect(issueLabelKey('something-new')).toBe('admin:ideaIssueOther');
  });

  it("writes today's date as the shop stores dates, in local time", () => {
    expect(localDate(new Date(2026, 11, 7, 23, 30))).toBe('2026-12-07');
  });
});

describe('recreating an approved idea for other bottles', () => {
  const frog = idea('i1', 'frog', 1, {
    status: 'approved',
    templateId: 't1',
  });

  it('offers the bottles with another label size, and says which were asked for before', () => {
    const size = frog.design.labelSize;
    const choices = recreateBottles(
      frog,
      [request('r1', ['b1']), { ...request('r2', ['b3']), sourceIdeaId: 'i1' }],
      [
        bottle('b1', 'Same size', [size.widthMm, size.heightMm]),
        bottle('b2', 'Taller', [size.widthMm, size.heightMm + 10]),
        bottle('b3', 'Shorter', [size.widthMm, size.heightMm - 10]),
        bottle('b4', 'No size', null),
      ],
    );
    expect(choices.map((each) => [each.bottle.name, each.asked])).toEqual([
      ['Taller', false],
      ['Shorter', true],
      ['No size', false],
    ]);
  });

  it('never calls it a near copy of its own family or of their templates', () => {
    const champagne = idea('i2', 'frog-champagne', 1, { requestId: 'r2' });
    const bordeaux = idea('i3', 'frog-bordeaux', 1, { requestId: 'r2' });
    const tiles = idea('i4', 'tiles', 1);
    const others = similarityOthers(
      champagne,
      [request('r1', ['b1']), { ...request('r2', ['b3']), sourceIdeaId: 'i1' }],
      [frog, champagne, bordeaux, tiles],
      [
        { id: 't1', handle: 'party-frog', design: frog.design },
        { id: 't2', handle: 'gold-classic', design: frog.design },
      ],
    );
    expect(others.map((each) => each.id)).toEqual(['gold-classic', 'tiles']);
  });

  it("also leaves out its label recreated for other bottles in the app (the design's id)", () => {
    const frog = idea('i1', 'party-frog', 2);
    const recreated = { ...frog.design, templateId: 'party-frog' };
    expect(
      similarityOthers(
        frog,
        [request('r1', ['b1'])],
        [frog],
        [
          { id: 't3', handle: 'frog-champagne', design: recreated },
          { id: 't2', handle: 'gold-classic', design: { ...frog.design, templateId: 'gold' } },
        ],
      ).map((each) => each.id),
    ).toEqual(['gold-classic']);
  });
});

describe('currentTemplate (what a new version of an approved idea can replace)', () => {
  const live = { id: 't1', handle: 'frog', name: 'Party frog', design: sampleDesign() };
  const first = idea('i1', 'frog', 1, { status: 'revision_requested', templateId: 't1' });
  const second = idea('i2', 'frog', 2);

  it('is the label made from the newest earlier version, if the shop still has it', () => {
    expect(currentTemplate(second, [second, first], [live])).toEqual({
      template: live,
      changed: false,
    });
    expect(currentTemplate(second, [second, first], [])).toBeNull();
    expect(currentTemplate(first, [second, first], [live])).toBeNull();
    const own = idea('i3', 'other', 1, { templateId: 't1' });
    expect(currentTemplate(second, [second, own], [live])).toBeNull();
    const newer = { ...live, id: 't2' };
    const third = idea('i4', 'frog', 3);
    const replaced = { ...second, templateId: 't2' };
    expect(currentTemplate(third, [first, replaced, third], [live, newer])?.template.id).toBe('t2');
  });

  it('only at the same label size', () => {
    const small = {
      ...live,
      design: { ...live.design, labelSize: { widthMm: 80, heightMm: 110 } },
    };
    expect(currentTemplate(second, [second, first], [small])).toBeNull();
  });

  it('says when the shop owner changed the label in the designer since', () => {
    // The bottle it was made on is no change.
    const moved = { ...live, design: { ...live.design, bottleId: 'bordeaux-750' } };
    expect(currentTemplate(second, [second, first], [moved])?.changed).toBe(false);
    const edited = { ...live, design: { ...live.design, background: { color: '#123456' } } };
    expect(
      currentTemplate(second, [second, first], [edited as unknown as typeof live])?.changed,
    ).toBe(true);
  });
});

describe('requestGroup (where the "Ideas" tab shows a request)', () => {
  const asked = request('r1', ['1']);
  it('waiting: an idea of it waits for the shop owner, whatever else is going on', () => {
    expect(requestGroup(asked, [idea('a', 'gold', 1)])).toBe('waiting');
    expect(requestGroup({ ...asked, status: 'working' }, [idea('a', 'gold', 1)])).toBe('waiting');
  });

  it('working: Claude still makes ideas, a new version or an answer', () => {
    expect(requestGroup({ ...asked, status: 'open' }, [])).toBe('working');
    const revision = idea('a', 'gold', 1, { status: 'revision_requested' });
    expect(requestGroup(asked, [revision])).toBe('working');
    // Followed by a newer version that is decided: nothing left to do.
    const newer = idea('b', 'gold', 2, { status: 'approved' });
    expect(requestGroup(asked, [revision, newer])).toBe('decided');
  });

  it('decided: everything else, also without ideas; ideas of other requests do not count', () => {
    expect(requestGroup(asked, [])).toBe('decided');
    expect(requestGroup(asked, [idea('a', 'gold', 1, { status: 'rejected' })])).toBe('decided');
    expect(requestGroup(asked, [idea('a', 'gold', 1, { requestId: 'r2' })])).toBe('decided');
  });
});

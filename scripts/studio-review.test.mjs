import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  addFeedbackRow,
  allowedRequest,
  feedbackRow,
  listCandidates,
  nextBatch,
  recordDecision,
  setNextBatch,
} from './studio-review-lib.mjs';

const FEEDBACK = `# Feedback

Every review decision, newest first.

| Date | Candidate | Version | Decision | Comment |
| ---- | --------- | ------- | -------- | ------- |
| 2026-12-15 | older | 1 | approved | Fine. |
`;

const BRIEF = `# Brief

## Categories

| Category | Id |
| -------- | -- |

## Next batch

Instructions from the last daily review. The batch follows these first, then the categories above.

- (none yet)
`;

const candidate = (id, version, status) => ({
  id,
  version,
  runId: '2026-12-16-batch',
  status,
  title: { de: `${id} de`, en: `${id} en` },
  category: 'modern-luxury',
  description: 'A label.',
  rationale: 'Because.',
  placeholderCopy: true,
  fields: {},
  createdAt: '2026-12-16T10:00:00Z',
  createdBy: 'label-studio/test',
});

let root;
const write = (path, content) => {
  mkdirSync(join(root, path, '..'), { recursive: true });
  writeFileSync(join(root, path), content);
};
const read = (path) => readFileSync(join(root, path), 'utf8');
const json = (data) => `${JSON.stringify(data, null, 2)}\n`;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'studio-review-'));
  write('design-studio/feedback.md', FEEDBACK);
  write('design-studio/brief.md', BRIEF);
  write(
    'design-studio/candidates/alpha/v1/candidate.json',
    json(candidate('alpha', 1, 'revision_requested')),
  );
  write(
    'design-studio/candidates/alpha/v2/candidate.json',
    json(candidate('alpha', 2, 'pending_review')),
  );
  write(
    'design-studio/candidates/alpha/v2/report.json',
    json({ checksum: 'x', passed: true, issues: [] }),
  );
  write('design-studio/candidates/beta/v1/candidate.json', json(candidate('beta', 1, 'rejected')));
  write(
    'design-studio/runs/2026-12-16-batch.json',
    json({ runId: '2026-12-16-batch', candidates: [{ id: 'alpha', version: 2, score: 91 }] }),
  );
});
afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('feedbackRow', () => {
  it('writes one table row and keeps the comment on one line without breaking the table', () => {
    const row = feedbackRow({
      date: '2026-12-16',
      id: 'alpha',
      version: 2,
      status: 'revision_requested',
      comment: 'Smaller | gold\nmore white space',
    });
    expect(row).toBe('| 2026-12-16 | alpha | 2 | revision | Smaller \\| gold more white space |');
  });

  it('writes approved and rejected as they are', () => {
    const row = (status) =>
      feedbackRow({ date: '2026-12-16', id: 'a', version: 1, status, comment: '' });
    expect(row('approved')).toContain('| approved |');
    expect(row('rejected')).toContain('| rejected |');
  });
});

describe('addFeedbackRow', () => {
  it('puts the new row first, under the table header (newest first)', () => {
    const lines = addFeedbackRow(FEEDBACK, '| new |').split('\n');
    const header = lines.findIndex((line) => line.startsWith('| ----'));
    expect(lines[header + 1]).toBe('| new |');
    expect(lines[header + 2]).toContain('older');
  });

  it('refuses a file without the feedback table', () => {
    expect(() => addFeedbackRow('# Feedback\n', '| new |')).toThrow();
  });
});

describe('next batch', () => {
  it('reads the instructions as plain lines', () => {
    expect(nextBatch(BRIEF)).toBe('(none yet)');
  });

  it('replaces the list with one bullet per line and keeps the rest of the brief', () => {
    const brief = setNextBatch(BRIEF, 'Wedding labels\n\n- Less gold  ');
    expect(brief).toContain('## Categories');
    expect(brief).toContain('The batch follows these first');
    expect(brief.endsWith('- Wedding labels\n- Less gold\n')).toBe(true);
    expect(nextBatch(brief)).toBe('Wedding labels\nLess gold');
  });

  it('writes "(none yet)" when the instructions are empty', () => {
    expect(nextBatch(setNextBatch(BRIEF, '  \n'))).toBe('(none yet)');
  });
});

describe('listCandidates', () => {
  it('lists the newest version of every candidate with its check result, score and previews', () => {
    const list = listCandidates(root);
    expect(list.map((entry) => [entry.id, entry.version, entry.status])).toEqual([
      ['alpha', 2, 'pending_review'],
      ['beta', 1, 'rejected'],
    ]);
    expect(list[0]).toMatchObject({
      title: { de: 'alpha de', en: 'alpha en' },
      passed: true,
      issues: [],
      score: 91,
      preview: '/design-studio/candidates/alpha/v2/preview.png',
      stressPreview: '/design-studio/candidates/alpha/v2/preview-stress.png',
      photoPreview: null,
    });
    expect(list[1]).toMatchObject({ passed: null, score: null });
  });
});

describe('recordDecision', () => {
  const decide = (decision) => recordDecision(root, decision, '2026-12-16');

  it('sets the status in candidate.json and puts the decision first in feedback.md', async () => {
    await decide({ id: 'alpha', version: 2, decision: 'reject', comment: 'Too dark.' });
    const saved = JSON.parse(read('design-studio/candidates/alpha/v2/candidate.json'));
    expect(saved.status).toBe('rejected');
    const rows = read('design-studio/feedback.md')
      .split('\n')
      .filter((line) => /^\| 2026/.test(line));
    expect(rows[0]).toMatch(/^\| 2026-12-16 \| alpha +\| 2 +\| rejected \| Too dark\. +\|$/);
    expect(rows[1]).toContain('older');
  });

  it('changes nothing but the status line in candidate.json', async () => {
    const before = read('design-studio/candidates/alpha/v2/candidate.json');
    await decide({ id: 'alpha', version: 2, decision: 'approve', comment: '' });
    expect(read('design-studio/candidates/alpha/v2/candidate.json')).toBe(
      before.replace('"status": "pending_review"', '"status": "approved"'),
    );
  });

  it('records a revision with what to change', async () => {
    await decide({ id: 'alpha', version: 2, decision: 'revision', comment: 'Bigger name.' });
    expect(JSON.parse(read('design-studio/candidates/alpha/v2/candidate.json')).status).toBe(
      'revision_requested',
    );
    expect(read('design-studio/feedback.md')).toMatch(/\| revision +\| Bigger name\./);
  });

  it('asks for a reason when rejecting and for the change when asking for a revision', async () => {
    await expect(
      decide({ id: 'alpha', version: 2, decision: 'reject', comment: ' ' }),
    ).rejects.toThrow(/reason/);
    await expect(
      decide({ id: 'alpha', version: 2, decision: 'revision', comment: '' }),
    ).rejects.toThrow(/change/);
    expect(read('design-studio/feedback.md')).toBe(FEEDBACK);
  });

  it('only decides the newest version of a candidate that waits for review', async () => {
    await expect(
      decide({ id: 'alpha', version: 1, decision: 'approve', comment: '' }),
    ).rejects.toThrow(/newest/);
    await expect(
      decide({ id: 'beta', version: 1, decision: 'approve', comment: '' }),
    ).rejects.toThrow(/review/);
    await expect(
      decide({ id: 'gamma', version: 1, decision: 'approve', comment: '' }),
    ).rejects.toThrow();
  });

  it('refuses ids, versions and decisions that are not plain values', async () => {
    for (const bad of [
      { id: '../alpha', version: 2, decision: 'approve', comment: '' },
      { id: 'alpha/v2', version: 2, decision: 'approve', comment: '' },
      { id: 'alpha', version: '2', decision: 'approve', comment: '' },
      { id: 'alpha', version: 2, decision: 'publish', comment: '' },
      { id: 'alpha', version: 2, decision: 'approve', comment: 5 },
    ]) {
      await expect(decide(bad)).rejects.toThrow();
    }
    expect(read('design-studio/feedback.md')).toBe(FEEDBACK);
  });
});

describe('allowedRequest', () => {
  const request = (method, headers) => ({
    method,
    headers: { host: '127.0.0.1:5199', ...headers },
  });

  it('allows reading and same-page JSON posts', () => {
    expect(allowedRequest(request('GET', {}))).toBe(true);
    expect(
      allowedRequest(
        request('POST', { origin: 'http://127.0.0.1:5199', 'content-type': 'application/json' }),
      ),
    ).toBe(true);
  });

  it('refuses posts from other websites, form posts and other host names', () => {
    expect(
      allowedRequest(
        request('POST', { origin: 'https://example.com', 'content-type': 'application/json' }),
      ),
    ).toBe(false);
    expect(allowedRequest(request('POST', { 'content-type': 'application/json' }))).toBe(false);
    expect(
      allowedRequest(
        request('POST', {
          origin: 'http://127.0.0.1:5199',
          'content-type': 'application/x-www-form-urlencoded',
        }),
      ),
    ).toBe(false);
    expect(allowedRequest({ method: 'GET', headers: { host: 'evil.example:5199' } })).toBe(false);
  });
});

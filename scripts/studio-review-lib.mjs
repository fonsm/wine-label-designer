// The label studio's review page, the part that runs in Node: lists the candidates and writes the
// owner's decisions into the studio's files (the candidate's candidate.json and feedback.md) and
// the instructions for the next batch into brief.md. Used by scripts/studio-review.mjs, which
// serves the page (src/studio/review.html) on 127.0.0.1 only. See docs/specs/design-studio.md.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { format, resolveConfig } from 'prettier';

/** The decisions on the page and the status each one gives the candidate. */
export const DECISIONS = {
  approve: 'approved',
  revision: 'revision_requested',
  reject: 'rejected',
};

const FEEDBACK_WORDS = {
  approved: 'approved',
  revision_requested: 'revision',
  rejected: 'rejected',
};
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_TEXT = 4000;
const NONE = '(none yet)';

const studio = (root, ...parts) => join(root, 'design-studio', ...parts);
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** One row of the feedback table; the comment stays on one line and cannot break the table. */
export function feedbackRow({ date, id, version, status, comment }) {
  const text = comment
    .replace(/\s*\n\s*/g, ' ')
    .replaceAll('|', '\\|')
    .trim();
  return `| ${date} | ${id} | ${String(version)} | ${FEEDBACK_WORDS[status]} | ${text} |`;
}

/** Puts a row first in the feedback table (the table is newest first). */
export function addFeedbackRow(markdown, row) {
  const lines = markdown.split('\n');
  const separator = lines.findIndex((line) => /^\|\s*-{3,}/.test(line));
  if (separator < 0) throw new Error('feedback.md has no feedback table');
  lines.splice(separator + 1, 0, row);
  return lines.join('\n');
}

function nextBatchSection(markdown) {
  const lines = markdown.split('\n');
  const start = lines.findIndex((line) => line.trim() === '## Next batch');
  if (start < 0) throw new Error('brief.md has no "## Next batch" section');
  const after = lines.findIndex((line, index) => index > start && line.startsWith('## '));
  return { lines, start, end: after < 0 ? lines.length : after };
}

/** The instructions for the next batch in brief.md, one per line. */
export function nextBatch(markdown) {
  const { lines, start, end } = nextBatchSection(markdown);
  return lines
    .slice(start + 1, end)
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2).trim())
    .join('\n');
}

/** Replaces the instructions for the next batch: one bullet per non-empty line. */
export function setNextBatch(markdown, text) {
  const { lines, start, end } = nextBatchSection(markdown);
  const body = lines.slice(start + 1, end);
  const firstBullet = body.findIndex((line) => line.startsWith('- '));
  const intro = (firstBullet < 0 ? body : body.slice(0, firstBullet)).join('\n').trimEnd();
  const items = text
    .split('\n')
    .map((line) => line.trim().replace(/^-\s*/, '').trim())
    .filter((line) => line.length > 0);
  const bullets = (items.length > 0 ? items : [NONE]).map((item) => `- ${item}`).join('\n');
  const section = `${lines[start]}\n${intro ? `${intro}\n\n` : '\n'}${bullets}\n`;
  const before = lines.slice(0, start).join('\n');
  const rest = lines.slice(end).join('\n');
  return `${before}\n${section}${rest ? `\n${rest}` : ''}`;
}

function versionsOf(root, id) {
  const dir = studio(root, 'candidates', id);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .map((name) => /^v([1-9]\d*)$/.exec(name)?.[1])
    .filter((n) => n !== undefined)
    .map(Number)
    .sort((a, b) => a - b);
}

function scores(root) {
  const dir = studio(root, 'runs');
  const result = new Map();
  if (!existsSync(dir)) return result;
  for (const name of readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .sort()) {
    for (const entry of readJson(join(dir, name)).candidates ?? []) {
      if (typeof entry.score === 'number')
        result.set(`${entry.id}@${String(entry.version)}`, entry.score);
    }
  }
  return result;
}

/** The newest version of every candidate, with its check result, score and previews. */
export function listCandidates(root) {
  const candidatesDir = studio(root, 'candidates');
  const scored = scores(root);
  return readdirSync(candidatesDir)
    .filter((id) => ID.test(id))
    .sort()
    .flatMap((id) => {
      const version = versionsOf(root, id).at(-1);
      if (version === undefined) return [];
      const dir = join(candidatesDir, id, `v${String(version)}`);
      if (!existsSync(join(dir, 'candidate.json'))) return [];
      const candidate = readJson(join(dir, 'candidate.json'));
      const report = existsSync(join(dir, 'report.json'))
        ? readJson(join(dir, 'report.json'))
        : null;
      const url = `/design-studio/candidates/${id}/v${String(version)}`;
      return [
        {
          id,
          version,
          status: candidate.status,
          title: candidate.title,
          category: candidate.category,
          description: candidate.description,
          rationale: candidate.rationale,
          revisionNote: candidate.revisionNote ?? null,
          passed: report ? report.passed : null,
          issues: report ? report.issues : [],
          score: scored.get(`${id}@${String(version)}`) ?? null,
          preview: `${url}/preview.png`,
          stressPreview: `${url}/preview-stress.png`,
          // Only a template with a photo spot has one.
          photoPreview: existsSync(join(dir, 'preview-photo.png'))
            ? `${url}/preview-photo.png`
            : null,
        },
      ];
    });
}

async function formatted(path, text) {
  const options = (await resolveConfig(path)) ?? {};
  return format(text, { ...options, filepath: path });
}

/**
 * Records the owner's decision on a candidate: sets the status in its candidate.json (only that
 * line changes) and puts a row first in feedback.md. Only the newest version of a candidate that
 * waits for review can be decided; a rejection needs a reason, a revision what to change.
 */
export async function recordDecision(root, input, today) {
  const { id, version, decision } = input ?? {};
  const comment = input?.comment ?? '';
  if (typeof id !== 'string' || !ID.test(id)) throw new Error('Unknown candidate.');
  if (!Number.isInteger(version) || version < 1) throw new Error('Unknown version.');
  if (!Object.hasOwn(DECISIONS, decision)) throw new Error('Unknown decision.');
  if (typeof comment !== 'string' || comment.length > MAX_TEXT) throw new Error('Invalid comment.');
  if (decision === 'reject' && !comment.trim())
    throw new Error('Please give a reason for the rejection.');
  if (decision === 'revision' && !comment.trim()) throw new Error('Please say what to change.');

  const versions = versionsOf(root, id);
  if (versions.length === 0) throw new Error(`Unknown candidate: ${id}.`);
  const newest = versions.at(-1);
  if (version !== newest)
    throw new Error(`Only the newest version (v${String(newest)}) can be decided.`);
  const candidatePath = studio(root, 'candidates', id, `v${String(version)}`, 'candidate.json');
  const text = readFileSync(candidatePath, 'utf8');
  const current = JSON.parse(text).status;
  if (current !== 'pending_review') {
    throw new Error(
      `${id} v${String(version)} does not wait for review (status: ${String(current)}).`,
    );
  }
  const statusLine = '"status": "pending_review"';
  if (text.split(statusLine).length !== 2)
    throw new Error('candidate.json has an unexpected layout.');
  const status = DECISIONS[decision];

  const feedbackPath = studio(root, 'feedback.md');
  const row = feedbackRow({ date: today, id, version, status, comment: comment.trim() });
  const feedback = await formatted(
    feedbackPath,
    addFeedbackRow(readFileSync(feedbackPath, 'utf8'), row),
  );
  writeFileSync(feedbackPath, feedback);
  writeFileSync(candidatePath, text.replace(statusLine, `"status": "${status}"`));
  return { id, version, status };
}

/** Writes the instructions for the next batch into brief.md. */
export async function saveNextBatch(root, text) {
  if (typeof text !== 'string' || text.length > MAX_TEXT) throw new Error('Invalid instructions.');
  const path = studio(root, 'brief.md');
  writeFileSync(path, await formatted(path, setNextBatch(readFileSync(path, 'utf8'), text)));
  return { text: nextBatch(readFileSync(path, 'utf8')) };
}

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

/**
 * Only requests from the review page itself: a local host name (against DNS rebinding), and for
 * writes a JSON body from the page's own origin (a form or script on another website cannot).
 */
export function allowedRequest({ method, headers }) {
  const host = headers.host ?? '';
  if (!LOCAL_HOSTS.has(host.replace(/:\d+$/, ''))) return false;
  if (method === 'GET' || method === 'HEAD') return true;
  const json = (headers['content-type'] ?? '').split(';')[0].trim() === 'application/json';
  return json && headers.origin === `http://${host}`;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 64_000) reject(new Error('Request too large.'));
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Invalid JSON.'));
      }
    });
    req.on('error', reject);
  });
}

const localDate = () => new Date().toLocaleDateString('sv-SE');

/** Connect middleware for the page's requests under /__studio/. */
export function createReviewApi(root) {
  const routes = {
    'GET /__studio/candidates': () => listCandidates(root),
    'GET /__studio/next-batch': () => ({
      text: nextBatch(readFileSync(studio(root, 'brief.md'), 'utf8')),
    }),
    'POST /__studio/decision': async (req) =>
      recordDecision(root, await readBody(req), localDate()),
    'POST /__studio/next-batch': async (req) => saveNextBatch(root, (await readBody(req))?.text),
  };
  return (req, res, next) => {
    const path = (req.url ?? '').split('?')[0];
    if (!path.startsWith('/__studio/')) {
      next();
      return;
    }
    const send = (code, data) => {
      res.statusCode = code;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(data));
    };
    if (!allowedRequest(req)) {
      send(403, { error: 'Forbidden.' });
      return;
    }
    const route = routes[`${req.method} ${path}`];
    if (!route) {
      send(404, { error: 'Not found.' });
      return;
    }
    Promise.resolve()
      .then(() => route(req))
      .then(
        (data) => send(200, data),
        (error) => send(400, { error: error instanceof Error ? error.message : String(error) }),
      );
  };
}

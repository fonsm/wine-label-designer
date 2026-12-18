// The label studio's review page (src/studio/review.html, served by npm run studio:review): shows
// the newest version of every candidate and sends the owner's decisions to the local server
// (scripts/studio-review-lib.mjs), which writes them into design-studio/. A local tool for the
// owner in English, not part of the app (whose UI text goes through i18next).

interface Issue {
  code: string;
  message: string;
}

interface ReviewItem {
  id: string;
  version: number;
  status: string;
  title: { de: string; en: string };
  category: string;
  description: string;
  rationale: string;
  revisionNote: string | null;
  passed: boolean | null;
  issues: Issue[];
  score: number | null;
  preview: string;
  stressPreview: string;
  /** With a sample photo (a template with a photo spot). */
  photoPreview: string | null;
}

type Decision = 'approve' | 'revision' | 'reject';

const DECISION_LABELS: Record<Decision, string> = {
  approve: 'Approve',
  revision: 'Revision',
  reject: 'Reject',
};
const STATUS_LABELS: Record<string, string> = {
  pending_review: 'waiting for review',
  approved: 'approved',
  revision_requested: 'revision requested',
  rejected: 'rejected',
  published: 'in the template library',
};
const PASS_MARK = 85;
const loadedAt = String(Date.now());

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options: { className?: string; text?: string } = {},
  ...children: Node[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (options.className) node.className = options.className;
  if (options.text !== undefined) node.textContent = options.text;
  node.append(...children);
  return node;
}

function byId(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing #${id}`);
  return node;
}

async function api(path: string, body?: unknown): Promise<unknown> {
  const response = await fetch(`/__studio/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json()) as { error?: string };
  if (!response.ok) throw new Error(data.error ?? `Request failed (${String(response.status)})`);
  return data;
}

function preview(src: string, caption: string): HTMLElement {
  const image = element('img');
  image.src = `${src}?t=${loadedAt}`;
  image.alt = caption;
  image.loading = 'lazy';
  const link = element('a', {}, image);
  link.href = image.src;
  link.target = '_blank';
  link.rel = 'noopener';
  return element('figure', {}, link, element('figcaption', { text: caption }));
}

function badges(item: ReviewItem): HTMLElement {
  const row = element('div', { className: 'badges' });
  if (item.score !== null) {
    const good = item.score >= PASS_MARK;
    row.append(
      element('span', {
        className: `badge ${good ? 'ok' : 'warn'}`,
        text: `Score ${String(item.score)}/100`,
      }),
    );
  }
  if (item.passed === null)
    row.append(element('span', { className: 'badge warn', text: 'Not rendered' }));
  else
    row.append(
      element('span', {
        className: `badge ${item.passed ? 'ok' : 'bad'}`,
        text: item.passed ? 'All checks passed' : `${String(item.issues.length)} check(s) failed`,
      }),
    );
  row.append(element('span', { className: 'badge', text: item.category }));
  return row;
}

function section(label: string, text: string): Node[] {
  return [
    element('p', { className: 'label', text: label }),
    element('p', { className: 'text', text }),
  ];
}

function card(item: ReviewItem, onDecided: (status: string) => void): HTMLElement {
  const comment = element('textarea');
  comment.placeholder = 'Feedback: what you like, what to change, or why you reject it';
  comment.setAttribute('aria-label', `Feedback on ${item.title.en}`);
  const message = element('p', { className: 'message' });
  message.setAttribute('role', 'status');
  const buttons = (Object.keys(DECISION_LABELS) as Decision[]).map((decision) => {
    const button = element('button', { className: decision, text: DECISION_LABELS[decision] });
    button.type = 'button';
    button.addEventListener('click', () => {
      void decide(decision);
    });
    return button;
  });

  async function decide(decision: Decision) {
    message.className = 'message';
    message.textContent = 'Saving…';
    for (const button of buttons) button.disabled = true;
    try {
      const result = (await api('decision', {
        id: item.id,
        version: item.version,
        decision,
        comment: comment.value,
      })) as { status: string };
      comment.disabled = true;
      message.className = 'message done';
      message.textContent = `Saved: ${STATUS_LABELS[result.status] ?? result.status}.`;
      onDecided(result.status);
    } catch (error) {
      for (const button of buttons) button.disabled = false;
      message.className = 'message error';
      message.textContent = error instanceof Error ? error.message : String(error);
    }
  }

  const info = element(
    'div',
    {},
    element('h3', { className: 'title', text: item.title.en }),
    element('p', {
      className: 'meta',
      text: `${item.title.de} · ${item.id} · version ${String(item.version)}`,
    }),
    badges(item),
  );
  if (item.issues.length > 0) {
    info.append(
      element(
        'ul',
        { className: 'issues' },
        ...item.issues.map((issue) => element('li', { text: issue.message })),
      ),
    );
  }
  if (item.revisionNote) info.append(...section('Changes in this version', item.revisionNote));
  info.append(
    ...section('Description', item.description),
    ...section('Why it works for buyers', item.rationale),
    comment,
    element('div', { className: 'actions' }, ...buttons),
    message,
  );
  const previews = element(
    'div',
    { className: 'previews' },
    preview(item.preview, 'As designed'),
    preview(item.stressPreview, 'With long buyer texts'),
    ...(item.photoPreview ? [preview(item.photoPreview, 'With a sample photo')] : []),
  );
  return element('article', { className: 'card' }, previews, info);
}

function decidedTable(items: ReviewItem[]): HTMLElement {
  if (items.length === 0) return element('p', { className: 'empty', text: 'Nothing yet.' });
  const rows = items.map((item) =>
    element(
      'tr',
      {},
      element('td', { text: item.title.en }),
      element('td', { text: `v${String(item.version)}` }),
      element('td', { text: STATUS_LABELS[item.status] ?? item.status }),
    ),
  );
  const head = element(
    'tr',
    {},
    element('th', { text: 'Candidate' }),
    element('th', { text: 'Version' }),
    element('th', { text: 'Status' }),
  );
  return element('table', {}, element('thead', {}, head), element('tbody', {}, ...rows));
}

async function load() {
  const pending = byId('pending');
  const decided = byId('decided');
  try {
    const items = (await api('candidates')) as ReviewItem[];
    const open = items.filter((item) => item.status === 'pending_review');
    const done = items.filter((item) => item.status !== 'pending_review');
    pending.replaceChildren(
      ...(open.length > 0
        ? open.map((item) =>
            card(item, (status) => {
              done.unshift({ ...item, status });
              decided.replaceChildren(decidedTable(done));
            }),
          )
        : [element('p', { className: 'empty', text: 'No candidates are waiting for review.' })]),
    );
    decided.replaceChildren(decidedTable(done));
  } catch (error) {
    pending.replaceChildren(
      element('p', {
        className: 'message error',
        text: `Could not load the candidates: ${error instanceof Error ? error.message : String(error)}`,
      }),
    );
  }
}

async function loadNextBatch() {
  const field = byId('next-batch') as HTMLTextAreaElement;
  const button = byId('save-batch') as HTMLButtonElement;
  const message = byId('batch-message');
  const show = (text: string, kind: '' | 'done' | 'error') => {
    message.className = `message ${kind}`;
    message.textContent = text;
  };
  try {
    const { text } = (await api('next-batch')) as { text: string };
    field.value = text === '(none yet)' ? '' : text;
  } catch (error) {
    show(error instanceof Error ? error.message : String(error), 'error');
  }
  button.addEventListener('click', () => {
    button.disabled = true;
    show('Saving…', '');
    api('next-batch', { text: field.value })
      .then(() => {
        show('Saved.', 'done');
      })
      .catch((error: unknown) => {
        show(error instanceof Error ? error.message : String(error), 'error');
      })
      .finally(() => {
        button.disabled = false;
      });
  });
}

void load();
void loadNextBatch();

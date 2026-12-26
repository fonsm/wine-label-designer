// The "Drafts" tab (docs/specs/admin.md, "Drafts from Claude"; the project owner, 2026-12-26): an
// inbox. What waits for the shop owner first, as pictures like the "Templates" gallery, opened in
// a side panel (IdeaPanel.tsx); then what Claude is doing, with each request's steps and whether
// the owner's Mac is looking; then what is in the shop, what was discarded, and the requests.
import { useEffect, useId, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { listAllTemplates, type AdminBottle } from './api';
import { errorText } from './errorText';
import { IdeaIcon, WithIcon } from './icons';
import { waitsForClaude } from './ideaChat';
import { checkIdea } from './ideaCheck';
import {
  inboxSections,
  lastChecked,
  macState,
  pageLanguage,
  requestProgress,
  type ClaudeTask,
} from './ideaInbox';
import { DraftPicture, IdeaPanel, type Check } from './IdeaPanel';
import {
  ideaTitle,
  requestsForBottle,
  similarityOthers,
  sizeText,
  type ShopTemplate,
} from './ideaReview';
import { storedDesign } from './previews';
import {
  listTemplateIdeas,
  listTemplateRequests,
  templateIdeasReady,
  type Refused,
  type TemplateIdea,
  type TemplateRequest,
} from './templateIdeas';

type Loaded =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'failed'; details: string }
  | {
      kind: 'ready';
      requests: TemplateRequest[];
      ideas: TemplateIdea[];
      broken: Refused[];
      /** The shop's label templates: a draft must not copy them, and may replace its own. */
      shopTemplates: ShopTemplate[];
    };

interface TemplateIdeasProps {
  bottles: AdminBottle[];
  /** Only this bottle's drafts, or all of them. */
  bottleId: string | null;
  /** To the form that asks Claude for drafts. */
  onRequest: () => void;
  /** A bottle's list of label templates changed in the shop. */
  onTemplateIds: (bottleId: string, ids: string[]) => void;
}

/** While something is on its way from Claude, the page looks for it this often (assumption). */
const REFRESH_MS = 15_000;

export default function TemplateIdeasPage({
  bottles,
  bottleId,
  onRequest,
  onTemplateIds,
}: TemplateIdeasProps) {
  const t = useT();
  const baseId = useId();
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' });
  const [filter, setFilter] = useState<string | null>(bottleId);
  const [checks, setChecks] = useState<Record<string, Check>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [deletedTitle, setDeletedTitle] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const checked = useRef(new Set<string>());
  // Counts what the shop owner changed here, so an older answer of the shop never undoes it.
  const changes = useRef(0);

  useEffect(() => {
    const run = { active: true };
    void (async () => {
      try {
        if (!(await templateIdeasReady())) {
          if (run.active) setLoaded({ kind: 'missing' });
          return;
        }
        const [requests, ideas, templates] = await Promise.all([
          listTemplateRequests(),
          listTemplateIdeas(),
          listAllTemplates().catch(() => []),
        ]);
        const shopTemplates = templates.flatMap((template) => {
          const design = storedDesign(template);
          const { id, handle, name } = template;
          return design ? [{ id, handle, name, design }] : [];
        });
        if (run.active) {
          setLoaded({
            kind: 'ready',
            requests: requests.requests,
            ideas: ideas.ideas,
            broken: [...requests.broken, ...ideas.broken],
            shopTemplates,
          });
        }
      } catch (error) {
        if (run.active) setLoaded({ kind: 'failed', details: errorText(error) });
      }
    })();
    return () => {
      run.active = false;
    };
  }, []);

  // One draft after the other, so the page stays responsive; each only once; what waits for the
  // shop owner first.
  useEffect(() => {
    if (loaded.kind !== 'ready') return;
    const run = { active: true };
    const { requests, ideas, shopTemplates } = loaded;
    const first = new Set(inboxSections(requests, ideas).toReview.map((idea) => idea.id));
    const order = [...ideas].sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id)));
    void (async () => {
      for (const idea of order) {
        if (checked.current.has(idea.id)) continue;
        const others = similarityOthers(idea, requests, ideas, shopTemplates);
        const check: Check = await checkIdea(idea, others).then(
          (result) => ({ kind: 'done', result }),
          (error: unknown) => ({ kind: 'failed', details: errorText(error) }),
        );
        if (!run.active) return;
        checked.current.add(idea.id);
        setChecks((current) => ({ ...current, [idea.id]: check }));
      }
    })();
    return () => {
      run.active = false;
    };
  }, [loaded]);

  // Claude's answers and new drafts appear by themselves, without opening the page again.
  const waiting = loaded.kind === 'ready' && waitsForClaude(loaded.requests, loaded.ideas);
  useEffect(() => {
    if (!waiting) return;
    const run = { active: true };
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setNow(Date.now());
      const before = changes.current;
      void Promise.all([listTemplateRequests(), listTemplateIdeas()]).then(
        ([requests, ideas]) => {
          if (!run.active || changes.current !== before) return;
          setLoaded((current) =>
            current.kind === 'ready'
              ? {
                  ...current,
                  requests: requests.requests,
                  ideas: ideas.ideas,
                  broken: [...requests.broken, ...ideas.broken],
                }
              : current,
          );
        },
        () => {
          // Not now: the next look may work, and what is shown stays.
        },
      );
    }, REFRESH_MS);
    return () => {
      run.active = false;
      window.clearInterval(timer);
    };
  }, [waiting]);

  function changed(idea: TemplateIdea) {
    changes.current += 1;
    setLoaded((current) =>
      current.kind === 'ready'
        ? { ...current, ideas: current.ideas.map((each) => (each.id === idea.id ? idea : each)) }
        : current,
    );
  }

  /** A label made from a draft, or replaced by its new version: what a next version replaces. */
  function templateSaved(template: ShopTemplate) {
    setLoaded((current) =>
      current.kind === 'ready'
        ? {
            ...current,
            shopTemplates: [
              ...current.shopTemplates.filter((each) => each.id !== template.id),
              template,
            ],
          }
        : current,
    );
  }

  function deleted(ids: string[], title: string) {
    changes.current += 1;
    setOpen(null);
    setDeletedTitle(title);
    setLoaded((current) =>
      current.kind === 'ready'
        ? { ...current, ideas: current.ideas.filter((each) => !ids.includes(each.id)) }
        : current,
    );
  }

  /** A request to recreate a draft for other bottles, shown at once. */
  function requested(request: TemplateRequest) {
    changes.current += 1;
    setLoaded((current) =>
      current.kind === 'ready' ? { ...current, requests: [request, ...current.requests] } : current,
    );
  }

  const ready = loaded.kind === 'ready' ? loaded : null;
  const requests = ready ? requestsForBottle(ready.requests, filter) : [];
  const ideas = ready
    ? ready.ideas.filter((idea) => requests.some((request) => request.id === idea.requestId))
    : [];
  const sections = inboxSections(requests, ideas);
  // The others are under "With Claude".
  const earlier = requests.filter((request) => request.status === 'done');
  const opened = ready?.ideas.find((idea) => idea.id === open);
  const tiles = (list: readonly TemplateIdea[]) => (
    <DraftGrid ideas={list} checks={checks} open={open} onOpen={setOpen} />
  );

  return (
    <section className="admin-panel admin-ideas">
      <div className="admin-page-head">
        <h2>{t('admin:ideasTitle')}</h2>
        {ready && (
          <button type="button" className="export-primary" onClick={onRequest}>
            <WithIcon icon={<IdeaIcon />}>{t('admin:requestIdeas')}</WithIcon>
          </button>
        )}
      </div>
      <p className="admin-intro">{t('admin:ideasPageIntro')}</p>
      {loaded.kind === 'loading' && <p role="status">{t('admin:ideasLoading')}</p>}
      {loaded.kind === 'missing' && <p className="editor-hint">{t('admin:ideasSetup')}</p>}
      {loaded.kind === 'failed' && (
        <p role="alert" className="admin-error">
          {t('admin:ideasFailed', { details: loaded.details })}
        </p>
      )}
      {ready && (
        <>
          {ready.broken.map((entry) => (
            <p key={entry.id} role="alert" className="admin-error">
              {t('admin:ideasBroken', { field: entry.reason, id: entry.id })}
            </p>
          ))}
          {bottles.length > 1 && (
            <div className="admin-ideas-filter">
              <label htmlFor={`${baseId}-filter`}>{t('admin:ideasFilter')}</label>
              <select
                id={`${baseId}-filter`}
                value={filter ?? ''}
                onChange={(event) => {
                  setFilter(event.target.value || null);
                }}
              >
                <option value="">{t('admin:ideasAllBottles')}</option>
                {bottles.map((bottle) => (
                  <option key={bottle.id} value={bottle.id}>
                    {bottle.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {deletedTitle !== null && (
            <p role="status">{t('admin:ideaDeleted', { name: deletedTitle })}</p>
          )}
          <div className={opened ? 'admin-gallery-area admin-gallery-open' : 'admin-gallery-area'}>
            <div className="admin-inbox">
              <section aria-labelledby={`${baseId}-review`}>
                <h3 id={`${baseId}-review`}>
                  {t('admin:draftsToReview', { count: sections.toReview.length })}
                </h3>
                {sections.toReview.length > 0 ? (
                  tiles(sections.toReview)
                ) : (
                  <p>
                    {requests.length === 0 ? t('admin:ideasNone') : t('admin:ideasNoneWaiting')}
                  </p>
                )}
              </section>
              {sections.withClaude.length > 0 && (
                <section aria-labelledby={`${baseId}-claude`}>
                  <h3 id={`${baseId}-claude`}>
                    {t('admin:draftsWithClaude', { count: sections.withClaude.length })}
                  </h3>
                  <MacLine checkedAt={lastChecked(ready.requests)} now={now} />
                  <ul className="admin-tasks">
                    {sections.withClaude.map((task) => (
                      <TaskRow
                        key={
                          task.kind === 'request' ? task.request.id : `${task.kind}-${task.idea.id}`
                        }
                        task={task}
                        ideas={ideas}
                        bottles={bottles}
                        onOpen={setOpen}
                      />
                    ))}
                  </ul>
                </section>
              )}
              {sections.approved.length > 0 && (
                <details className="admin-idea-group">
                  <summary>
                    {t('admin:draftsApproved', { count: sections.approved.length })}
                  </summary>
                  {tiles(sections.approved)}
                </details>
              )}
              {sections.rejected.length > 0 && (
                <details className="admin-idea-group">
                  <summary>
                    {t('admin:draftsRejected', { count: sections.rejected.length })}
                  </summary>
                  {tiles(sections.rejected)}
                </details>
              )}
              {earlier.length > 0 && (
                <details className="admin-idea-group">
                  <summary>{t('admin:draftsRequests', { count: earlier.length })}</summary>
                  <ul className="admin-tasks">
                    {earlier.map((request) => (
                      <TaskRow
                        key={request.id}
                        task={{ kind: 'request', request }}
                        ideas={ideas}
                        bottles={bottles}
                        onOpen={setOpen}
                      />
                    ))}
                  </ul>
                </details>
              )}
            </div>
            {opened && (
              <IdeaPanel
                key={opened.id}
                idea={opened}
                request={ready.requests.find((request) => request.id === opened.requestId)}
                ideas={ready.ideas}
                requests={ready.requests}
                bottles={bottles}
                checks={checks}
                shopTemplates={ready.shopTemplates}
                onClose={() => {
                  setOpen(null);
                  document.getElementById(`draft-${opened.id}`)?.focus();
                }}
                onSending={() => {
                  changes.current += 1;
                }}
                onChanged={changed}
                onDeleted={deleted}
                onRequested={requested}
                onTemplateIds={onTemplateIds}
                onTemplateSaved={templateSaved}
              />
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** Drafts as pictures, like the "Templates" gallery; a click opens one in the side panel. */
function DraftGrid({
  ideas,
  checks,
  open,
  onOpen,
}: {
  ideas: readonly TemplateIdea[];
  checks: Record<string, Check>;
  open: string | null;
  onOpen: (id: string) => void;
}) {
  const t = useT();
  const language = pageLanguage();
  return (
    <ul className="admin-gallery admin-drafts">
      {ideas.map((idea) => {
        const title = ideaTitle(idea.details, language);
        const check = checks[idea.id];
        return (
          <li key={idea.id} className={idea.id === open ? 'admin-card-picked' : undefined}>
            <button
              id={`draft-${idea.id}`}
              type="button"
              className="admin-card-picture"
              aria-label={t('admin:draftOpen', { name: title })}
              aria-expanded={idea.id === open}
              onClick={() => {
                onOpen(idea.id);
              }}
            >
              <DraftPicture
                src={check?.kind === 'done' ? check.result.preview : null}
                design={idea.design}
                alt=""
              />
            </button>
            <strong>{title}</strong>
            <p className="editor-hint">
              {[
                sizeText(idea.design.labelSize),
                idea.details.version > 1 &&
                  t('admin:draftVersion', { version: idea.details.version }),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

const STEPS = ['sent', 'working', 'ready'] as const;

/** A request with its three steps, a new version on its way, or a question waiting. */
function TaskRow({
  task,
  ideas,
  bottles,
  onOpen,
}: {
  task: ClaudeTask;
  ideas: readonly TemplateIdea[];
  bottles: readonly AdminBottle[];
  onOpen: (id: string) => void;
}) {
  const t = useT();
  if (task.kind !== 'request') {
    const title = ideaTitle(task.idea.details, pageLanguage());
    return (
      <li>
        <button
          type="button"
          className="admin-link-button"
          onClick={() => {
            onOpen(task.idea.id);
          }}
        >
          {t(task.kind === 'revision' ? 'admin:taskRevision' : 'admin:taskQuestion', {
            name: title,
          })}
        </button>
      </li>
    );
  }
  const { request } = task;
  const progress = requestProgress(request, ideas, bottles);
  const names = request.bottleIds.flatMap((id) => {
    const bottle = bottles.find((each) => each.id === id);
    return bottle ? [bottle.name] : [];
  });
  const at = STEPS.indexOf(progress.step);
  return (
    <li aria-label={t('admin:requestHeading', { date: request.requestedAt.slice(0, 10) })}>
      <p>
        <strong>{t('admin:requestHeading', { date: request.requestedAt.slice(0, 10) })}</strong>
        {names.length > 0 && ` · ${names.join(', ')}`}
      </p>
      {/* The shop owner's own words. */}
      <blockquote>{request.brief}</blockquote>
      <ol className="admin-steps">
        {STEPS.map((step, index) => (
          <li
            key={step}
            aria-current={index === at ? 'step' : undefined}
            className={index <= at ? 'admin-step-done' : undefined}
          >
            {step !== 'ready'
              ? t(step === 'sent' ? 'admin:stepSent' : 'admin:stepWorking')
              : progress.step === 'ready'
                ? t('admin:stepReady', { count: progress.drafts })
                : t('admin:stepReadyLater')}
          </li>
        ))}
      </ol>
      {progress.missing.length > 0 && (
        <p className="editor-hint">
          {t('admin:stepMissing', { sizes: progress.missing.map(sizeText).join(', ') })}
        </p>
      )}
    </li>
  );
}

/** Whether the shop owner's Mac is looking: Claude only works while it is on. */
function MacLine({ checkedAt, now }: { checkedAt: string | null; now: number }) {
  const t = useT();
  const state = macState(checkedAt, now);
  if (state === 'unknown' || checkedAt === null)
    return <p className="editor-hint">{t('admin:macUnknown')}</p>;
  const minutes = Math.max(1, Math.round((now - Date.parse(checkedAt)) / 60_000));
  if (state === 'recent')
    return <p className="admin-mac-recent">{t('admin:macRecent', { count: minutes })}</p>;
  const time = new Intl.DateTimeFormat(pageLanguage(), {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(checkedAt));
  return <p className="admin-warning">{t('admin:macAway', { time })}</p>;
}

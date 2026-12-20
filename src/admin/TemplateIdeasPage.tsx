// "Template ideas" (docs/specs/admin.md): the shop's requests, newest first, each with the ideas
// Claude Code made for it. Each idea is checked and drawn here, as designed and with long buyer
// texts; the shop owner approves it onto bottles of exactly its label size (a new Label template,
// linked like "New template"), asks for a revision or rejects it, with a comment Claude reads.
import { useEffect, useId, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import type { Design } from '../model/schema';
import { LazyBottlePreview } from '../preview/LazyBottlePreview';
import {
  createTemplate,
  listAllTemplates,
  saveFailureText,
  saveTemplate,
  setBottleTemplates,
  TemplateNotLinkedError,
  type AdminBottle,
} from './api';
import { IdeaIcon, WithIcon } from './icons';
import { errorText } from './errorText';
import { ChatThread } from './ChatThread';
import { DeleteIdea } from './DeleteIdea';
import {
  appendMessage,
  awaitsAnswer,
  ChatFullError,
  conversation,
  isNewestVersion,
  MAX_MESSAGE_LENGTH,
  waitsForClaude,
} from './ideaChat';
import { checkIdea, type IdeaCheckResult } from './ideaCheck';
import {
  currentTemplate,
  ideaBottles,
  ideaTitle,
  issueLabelKey,
  localDate,
  REQUEST_GROUPS,
  requestGroup,
  requestIdeas,
  requestsForBottle,
  similarityOthers,
  sizeText,
  waitingIdeas,
  type RequestGroup,
  type ShopTemplate,
} from './ideaReview';
import { printBottle } from './print';
import { RecreateIdea } from './RecreateIdea';
import {
  decideIdea,
  listTemplateIdeas,
  listTemplateRequests,
  templateIdeasReady,
  type Refused,
  type TemplateIdea,
  type TemplateRequest,
} from './templateIdeas';
import { storedDesign } from './previews';

type Loaded =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'failed'; details: string }
  | {
      kind: 'ready';
      requests: TemplateRequest[];
      ideas: TemplateIdea[];
      broken: Refused[];
      /** Each request's part of the page. */
      groups: Groups;
      /** The shop's label templates: an idea must not copy them. */
      shopTemplates: ShopTemplate[];
    };

type Groups = Record<string, RequestGroup>;

/** A request stays in its part while the page is open, so nothing jumps or loses its text. */
const groupsOf = (
  known: Groups,
  requests: readonly TemplateRequest[],
  ideas: readonly TemplateIdea[],
): Groups =>
  Object.fromEntries(
    requests.map((request) => [request.id, known[request.id] ?? requestGroup(request, ideas)]),
  );

type Check = { kind: 'done'; result: IdeaCheckResult } | { kind: 'failed'; details: string };

interface TemplateIdeasProps {
  bottles: AdminBottle[];
  /** Only this bottle's requests, or all of them. */
  bottleId: string | null;
  /** To the form that asks for new ideas. */
  onRequest: () => void;
  /** A bottle's list of label templates changed in the shop. */
  onTemplateIds: (bottleId: string, ids: string[]) => void;
}

/** While something is on its way from Claude, the page looks for it this often (assumption). */
const REFRESH_MS = 15_000;

/** The page's language (src/admin/main.tsx sets it). */
const pageLanguage = () => document.documentElement.lang || 'en';

export default function TemplateIdeasPage({
  bottles,
  bottleId,
  onRequest,
  onTemplateIds,
}: TemplateIdeasProps) {
  const t = useT();
  const filterId = useId();
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' });
  const [filter, setFilter] = useState<string | null>(bottleId);
  const [checks, setChecks] = useState<Record<string, Check>>({});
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
            groups: groupsOf({}, requests.requests, ideas.ideas),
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

  // One idea after the other, so the page stays responsive; each only once.
  useEffect(() => {
    if (loaded.kind !== 'ready') return;
    const run = { active: true };
    const { requests, ideas, shopTemplates } = loaded;
    void (async () => {
      for (const idea of ideas) {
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

  // Claude's answers and new versions appear by themselves, without opening the page again.
  const waiting = loaded.kind === 'ready' && waitsForClaude(loaded.requests, loaded.ideas);
  useEffect(() => {
    if (!waiting) return;
    const run = { active: true };
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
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
                  groups: groupsOf(current.groups, requests.requests, ideas.ideas),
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

  /** A label made from an idea, or replaced by its new version: what a next version replaces. */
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

  /** Ideas deleted from the shop for good. */
  function deleted(ids: string[]) {
    changes.current += 1;
    setLoaded((current) =>
      current.kind === 'ready'
        ? { ...current, ideas: current.ideas.filter((each) => !ids.includes(each.id)) }
        : current,
    );
  }

  /** A request to recreate an idea, shown at once. */
  function requested(request: TemplateRequest) {
    changes.current += 1;
    setLoaded((current) => {
      if (current.kind !== 'ready') return current;
      const requests = [request, ...current.requests];
      return { ...current, requests, groups: groupsOf(current.groups, requests, current.ideas) };
    });
  }

  const waitingCount = loaded.kind === 'ready' ? waitingIdeas(loaded.ideas) : 0;

  return (
    <section className="admin-panel admin-ideas">
      <div className="admin-page-head">
        <h2>{t('admin:ideasTitle')}</h2>
        {loaded.kind === 'ready' && (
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
      {loaded.kind === 'ready' && (
        <>
          {loaded.broken.map((entry) => (
            <p key={entry.id} role="alert" className="admin-error">
              {t('admin:ideasBroken', { field: entry.reason, id: entry.id })}
            </p>
          ))}
          <div className="admin-ideas-filter">
            <label htmlFor={filterId}>{t('admin:ideasFilter')}</label>
            <select
              id={filterId}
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
          {requestsForBottle(loaded.requests, filter).length === 0 && <p>{t('admin:ideasNone')}</p>}
          {REQUEST_GROUPS.map((group) => {
            const requests = requestsForBottle(loaded.requests, filter).filter(
              (request) => loaded.groups[request.id] === group,
            );
            if (requests.length === 0 && group !== 'waiting') return null;
            const sections = (
              <>
                {requests.map((request) => (
                  <RequestSection
                    key={request.id}
                    request={request}
                    requests={loaded.requests}
                    ideas={requestIdeas(request, loaded.ideas)}
                    onSending={() => {
                      changes.current += 1;
                    }}
                    bottles={bottles}
                    checks={checks}
                    shopTemplates={loaded.shopTemplates}
                    onTemplateSaved={templateSaved}
                    onChanged={changed}
                    onDeleted={deleted}
                    onRequested={requested}
                    onTemplateIds={onTemplateIds}
                  />
                ))}
              </>
            );
            if (group === 'decided') {
              return (
                <details key={group} className="admin-idea-group">
                  <summary>
                    {t(GROUP_KEYS[group])} ({requests.length})
                  </summary>
                  {sections}
                </details>
              );
            }
            return (
              <div key={group} className="admin-idea-group">
                <h3>{t(GROUP_KEYS[group])}</h3>
                {group === 'waiting' && (
                  <p>
                    {waitingCount > 0
                      ? t('admin:ideasWaiting', { count: waitingCount })
                      : t('admin:ideasNoneWaiting')}
                  </p>
                )}
                {sections}
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}

const GROUP_KEYS = {
  waiting: 'admin:groupWaiting',
  working: 'admin:groupWorking',
  decided: 'admin:groupDecided',
} as const;

const REQUEST_STATUS_KEYS = {
  open: 'admin:requestOpen',
  working: 'admin:requestWorking',
  done: 'admin:requestDone',
} as const;

function RequestSection({
  request,
  requests,
  ideas,
  onSending,
  bottles,
  checks,
  shopTemplates,
  onTemplateSaved,
  onChanged,
  onDeleted,
  onRequested,
  onTemplateIds,
}: {
  request: TemplateRequest;
  requests: readonly TemplateRequest[];
  ideas: TemplateIdea[];
  /** Something is being saved: an answer of the shop from before is out of date. */
  onSending: () => void;
  bottles: AdminBottle[];
  checks: Record<string, Check>;
  shopTemplates: readonly ShopTemplate[];
  onTemplateSaved: (template: ShopTemplate) => void;
  onChanged: (idea: TemplateIdea) => void;
  onDeleted: (ids: string[]) => void;
  onRequested: (request: TemplateRequest) => void;
  onTemplateIds: (bottleId: string, ids: string[]) => void;
}) {
  const t = useT();
  const headingId = useId();
  // The idea deleted last: its card is gone, so this line says so and takes the keyboard.
  const [deletedTitle, setDeletedTitle] = useState<string | null>(null);
  const deletedLine = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (deletedTitle !== null) deletedLine.current?.focus();
  }, [deletedTitle]);
  const names = request.bottleIds.flatMap((id) => {
    const bottle = bottles.find((each) => each.id === id);
    return bottle ? [bottle.name] : [];
  });
  return (
    <section className="admin-idea-request" aria-labelledby={headingId}>
      <h4 id={headingId}>
        {t('admin:requestHeading', { date: request.requestedAt.slice(0, 10) })}
      </h4>
      {/* The brief and the bottles' names are the shop's own text. */}
      <blockquote>{request.brief}</blockquote>
      <p>{t('admin:requestFor', { bottles: names.join(', ') })}</p>
      <p>{t(REQUEST_STATUS_KEYS[request.status])}</p>
      {request.note && <p>{t('admin:requestNote', { note: request.note })}</p>}
      {deletedTitle !== null && (
        <p ref={deletedLine} role="status" tabIndex={-1}>
          {t('admin:ideaDeleted', { name: deletedTitle })}
        </p>
      )}
      {ideas.length === 0 && request.status === 'done' && <p>{t('admin:requestNoIdeas')}</p>}
      {ideas.map((idea) => (
        <IdeaCard
          key={idea.id}
          idea={idea}
          request={request}
          ideas={ideas}
          onSending={onSending}
          requests={requests}
          bottles={bottles}
          check={checks[idea.id]}
          current={currentTemplate(idea, ideas, shopTemplates)}
          onTemplateSaved={onTemplateSaved}
          onChanged={onChanged}
          onDeleted={(ids, title) => {
            onDeleted(ids);
            setDeletedTitle(title);
          }}
          onRequested={onRequested}
          onTemplateIds={onTemplateIds}
        />
      ))}
    </section>
  );
}

type Status =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'error'; message: string }
  /** Done, with something the shop owner must still do. */
  | { kind: 'notice'; message: string };

function IdeaCard({
  idea,
  request,
  ideas,
  onSending,
  requests,
  bottles,
  check,
  current,
  onTemplateSaved,
  onChanged,
  onDeleted,
  onRequested,
  onTemplateIds,
}: {
  idea: TemplateIdea;
  request: TemplateRequest;
  /** The request's ideas, with the other versions of this one. */
  ideas: readonly TemplateIdea[];
  onSending: () => void;
  requests: readonly TemplateRequest[];
  bottles: AdminBottle[];
  check: Check | undefined;
  /** The label in the shop that this new version can replace. */
  current: ReturnType<typeof currentTemplate>;
  onTemplateSaved: (template: ShopTemplate) => void;
  onChanged: (idea: TemplateIdea) => void;
  onDeleted: (ids: string[], title: string) => void;
  onRequested: (request: TemplateRequest) => void;
  onTemplateIds: (bottleId: string, ids: string[]) => void;
}) {
  const t = useT();
  const titleId = useId();
  const nameId = useId();
  const feedbackId = useId();
  const feedbackHintId = useId();
  const title = ideaTitle(idea.details, pageLanguage());
  const { fitting, resized } = ideaBottles(idea, request, bottles);
  /** A new version replaces its label unless the shop owner wants both. */
  const [keepBoth, setKeepBoth] = useState(false);
  const replaced = keepBoth ? null : current;
  const [typedName, setName] = useState<string | null>(null);
  const name = typedName ?? replaced?.template.name ?? title;
  const [ticked, setTicked] = useState<ReadonlySet<string>>(
    () => new Set(fitting.filter((choice) => choice.requested).map((choice) => choice.bottle.id)),
  );
  const [comment, setComment] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [showBottle, setShowBottle] = useState(false);
  // A template already made from this idea (when only recording the decision failed).
  const [createdId, setCreatedId] = useState<string | null>(null);
  const size = sizeText(idea.design.labelSize);
  const passed = check?.kind === 'done' && check.result.issues.length === 0;
  const pending = idea.status === 'pending_review';
  const saving = status.kind === 'saving';
  const newest = isNewestVersion(idea, ideas);
  const talk = conversation(idea, ideas);
  const offeredOn = bottles
    .filter((bottle) => current && bottle.templateIds.includes(current.template.id))
    .map((bottle) => bottle.name);
  const previewBottle =
    fitting.find((choice) => ticked.has(choice.bottle.id))?.bottle ?? fitting[0]?.bottle;

  function toggle(id: string) {
    setTicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /** The new version in place of its label, which keeps its bottles, then the decision. */
  async function replace(template: ShopTemplate) {
    if (saving || !passed) return;
    setStatus({ kind: 'saving' });
    onSending();
    const templateName = name.trim() || template.name;
    const design = { ...idea.design, bottleId: template.design.bottleId };
    const decidedAt = localDate();
    try {
      await saveTemplate(template.id, templateName, design);
    } catch (error) {
      setStatus({ kind: 'error', message: saveFailureText(t, error, 'label') });
      return;
    }
    const decision = { status: 'approved' as const, decidedAt, templateId: template.id };
    try {
      await decideIdea(idea.id, { ...decision, comment });
    } catch (error) {
      const details = errorText(error);
      setStatus({ kind: 'error', message: t('admin:ideaDecisionFailed', { details }) });
      return;
    }
    setStatus({ kind: 'idle' });
    onTemplateSaved({ ...template, name: templateName, design });
    onChanged({ ...idea, ...decision, comment: comment.trim() || null });
  }

  /** A new Label template on the ticked bottles, then the decision. */
  async function approve() {
    if (saving || !passed) return;
    const chosen = fitting
      .filter((choice) => ticked.has(choice.bottle.id))
      .map((choice) => choice.bottle);
    const [first, ...rest] = chosen;
    if (!first) {
      setStatus({ kind: 'error', message: t('admin:ideaNeedsBottle') });
      return;
    }
    setStatus({ kind: 'saving' });
    onSending();
    const templateName = name.trim() || title;
    const notLinked: string[] = [];
    let templateId = createdId;
    if (templateId === null) {
      try {
        templateId = await createTemplate(first, templateName, {
          ...idea.design,
          bottleId: first.shape,
        });
        onTemplateIds(first.id, [...first.templateIds, templateId]);
      } catch (error) {
        if (!(error instanceof TemplateNotLinkedError)) {
          setStatus({ kind: 'error', message: saveFailureText(t, error, 'label') });
          return;
        }
        templateId = error.id;
        notLinked.push(first.name);
      }
      setCreatedId(templateId);
      for (const bottle of rest) {
        const ids = [...bottle.templateIds, templateId];
        try {
          await setBottleTemplates(bottle.id, ids);
          onTemplateIds(bottle.id, ids);
        } catch {
          notLinked.push(bottle.name);
        }
      }
    }
    const decidedAt = localDate();
    try {
      await decideIdea(idea.id, { status: 'approved', comment, decidedAt, templateId });
    } catch (error) {
      setStatus({
        kind: 'error',
        message: t('admin:ideaDecisionFailed', { details: errorText(error) }),
      });
      return;
    }
    setStatus(
      notLinked.length > 0
        ? {
            kind: 'notice',
            message: t('admin:ideaNotLinked', {
              name: templateName,
              bottles: notLinked.join(', '),
            }),
          }
        : { kind: 'idle' },
    );
    onTemplateSaved({
      id: templateId,
      handle: idea.details.id,
      name: templateName,
      design: { ...idea.design, bottleId: chosen[0]?.shape ?? idea.design.bottleId },
    });
    onChanged({
      ...idea,
      status: 'approved',
      comment: comment.trim() || null,
      decidedAt,
      templateId,
    });
  }

  /** A revision or a rejection: both need a comment, which the next ideas learn from. */
  async function decide(decision: 'revision_requested' | 'rejected') {
    if (saving) return;
    // Nothing new to add: the shop owner's last message says why.
    const text = comment.trim() || (idea.chatShop?.at(-1)?.text ?? '');
    if (text === '') {
      setStatus({ kind: 'error', message: t('admin:ideaNeedsComment') });
      return;
    }
    setStatus({ kind: 'saving' });
    onSending();
    const decidedAt = localDate();
    try {
      await decideIdea(idea.id, { status: decision, comment: text, decidedAt });
    } catch (error) {
      setStatus({ kind: 'error', message: t('admin:saveFailed', { details: errorText(error) }) });
      return;
    }
    setStatus({ kind: 'idle' });
    setComment('');
    onChanged({ ...idea, status: decision, comment: text, decidedAt });
  }

  /** A message to Claude: discusses the idea, decides nothing. */
  async function sendMessage() {
    if (saving) return;
    if (comment.trim() === '') {
      setStatus({ kind: 'error', message: t('admin:chatEmpty') });
      return;
    }
    setStatus({ kind: 'saving' });
    onSending();
    try {
      const message = { at: new Date().toISOString(), text: comment };
      const chatShop = await appendMessage(idea.id, 'shop', message);
      setComment('');
      setStatus({ kind: 'idle' });
      onChanged({ ...idea, chatShop });
    } catch (error) {
      const details = errorText(error);
      let text = t('admin:saveFailed', { details });
      if (error instanceof ChatFullError) text = t('admin:chatFull');
      // Shopify names the field when the shop's definition does not have it yet.
      else if (details.includes('chat_shop')) text = t('admin:chatSetup');
      setStatus({ kind: 'error', message: text });
    }
  }

  return (
    <article className="admin-idea" aria-labelledby={titleId}>
      <h5 id={titleId}>{title}</h5>
      <p className="admin-idea-meta">
        <code>{idea.details.id}</code> ·{' '}
        {t('admin:ideaMeta', { version: idea.details.version, size })}
      </p>
      <div className="admin-idea-body">
        <div className="admin-idea-previews">
          <IdeaPreview
            src={check?.kind === 'done' ? check.result.preview : null}
            design={idea.design}
            alt={`${title}: ${t('admin:ideaPreview')}`}
            caption={t('admin:ideaPreview')}
          />
          <IdeaPreview
            src={check?.kind === 'done' ? check.result.stressPreview : null}
            design={idea.design}
            alt={`${title}: ${t('admin:ideaStressPreview')}`}
            caption={t('admin:ideaStressPreview')}
          />
        </div>
        <div className="admin-idea-side">
          <CheckResult check={check} />
          <h6>{t('admin:ideaDescription')}</h6>
          <p>{idea.details.description}</p>
          <h6>{t('admin:ideaRationale')}</h6>
          <p>{idea.details.rationale}</p>
          {previewBottle && (
            <div className="admin-actions">
              <button
                type="button"
                aria-expanded={showBottle}
                onClick={() => {
                  setShowBottle(!showBottle);
                }}
              >
                {showBottle ? t('admin:ideaHideBottle') : t('admin:ideaShowOnBottle')}
              </button>
            </div>
          )}
          {showBottle && previewBottle && (
            <div className="admin-idea-bottle">
              <LazyBottlePreview
                design={{ ...idea.design, bottleId: previewBottle.shape }}
                bottle={printBottle(previewBottle)}
              />
            </div>
          )}
          {idea.status === 'approved' && (
            <>
              <p className="admin-idea-decision">
                {t('admin:ideaApproved', { date: idea.decidedAt ?? '' })}
              </p>
              <RecreateIdea
                idea={idea}
                title={title}
                requests={requests}
                bottles={bottles}
                onRequested={onRequested}
              />
            </>
          )}
          {idea.status === 'revision_requested' && (
            <p className="admin-idea-decision">
              {t('admin:ideaRevisionRequested', {
                date: idea.decidedAt ?? '',
                comment: idea.comment ?? '',
              })}
            </p>
          )}
          {idea.status === 'revision_requested' &&
            idea.templateId !== null &&
            !ideas.some(
              (each) =>
                each.details.id === idea.details.id &&
                each.details.version > idea.details.version &&
                each.status === 'approved',
            ) && <p className="editor-hint">{t('admin:ideaStillOffered')}</p>}
          {idea.status === 'rejected' && (
            <p className="admin-idea-decision">
              {t('admin:ideaRejected', { date: idea.decidedAt ?? '', comment: idea.comment ?? '' })}
            </p>
          )}
          {idea.status === 'rejected' && newest && (
            <DeleteIdea
              idea={idea}
              ideas={ideas}
              title={title}
              onSending={onSending}
              onRestored={onChanged}
              onDeleted={onDeleted}
            />
          )}
          {pending && (passed || check?.kind === 'done' || resized.length > 0) && (
            <div className="admin-idea-decide">
              {check?.kind === 'done' && !passed && (
                <p className="editor-hint">{t('admin:ideaCannotApprove')}</p>
              )}
              {passed && (
                <>
                  {current && (
                    <fieldset>
                      <legend>{t('admin:ideaReplaceAsk')}</legend>
                      <label className="admin-check">
                        <input
                          type="radio"
                          name={`${nameId}-replace`}
                          checked={!keepBoth}
                          onChange={() => {
                            setKeepBoth(false);
                          }}
                        />
                        {t('admin:ideaReplace', { name: current.template.name })}
                      </label>
                      <label className="admin-check">
                        <input
                          type="radio"
                          name={`${nameId}-replace`}
                          checked={keepBoth}
                          onChange={() => {
                            setKeepBoth(true);
                          }}
                        />
                        {t('admin:ideaKeepBoth')}
                      </label>
                    </fieldset>
                  )}
                  <label htmlFor={nameId}>{t('admin:ideaName')}</label>
                  <input
                    id={nameId}
                    value={name}
                    maxLength={100}
                    onChange={(event) => {
                      setName(event.target.value);
                    }}
                  />
                  {replaced && (
                    <>
                      <p className="editor-hint">
                        {offeredOn.length > 0
                          ? t('admin:ideaReplaceHint', { bottles: offeredOn.join(', ') })
                          : t('admin:ideaReplaceNowhere')}
                      </p>
                      {replaced.changed && (
                        <p className="editor-hint">{t('admin:ideaReplaceChanged')}</p>
                      )}
                      <div className="admin-actions">
                        <button
                          type="button"
                          className="export-primary"
                          aria-disabled={saving}
                          onClick={() => void replace(replaced.template)}
                        >
                          {t('admin:ideaReplaceConfirm')}
                        </button>
                      </div>
                    </>
                  )}
                  {!replaced && (
                    <>
                      <fieldset>
                        <legend>{t('admin:ideaBottles')}</legend>
                        {fitting.length === 0 && <p>{t('admin:ideaNoFittingBottle')}</p>}
                        {fitting.map(({ bottle }) => (
                          <label key={bottle.id} className="admin-check">
                            <input
                              type="checkbox"
                              checked={ticked.has(bottle.id)}
                              onChange={() => {
                                toggle(bottle.id);
                              }}
                            />
                            {bottle.name}
                          </label>
                        ))}
                      </fieldset>
                      {fitting.length > 0 && (
                        <>
                          <p className="editor-hint">{t('admin:ideaApproveHint')}</p>
                          <div className="admin-actions">
                            <button
                              type="button"
                              className="export-primary"
                              aria-disabled={saving}
                              onClick={() => void approve()}
                            >
                              {t('admin:ideaApprove')}
                            </button>
                          </div>
                        </>
                      )}
                    </>
                  )}
                </>
              )}
              {resized.map((bottle) => (
                <p key={bottle.id} className="editor-hint">
                  {t('admin:ideaResized', {
                    name: bottle.name,
                    size,
                    now: bottle.labelSize ? sizeText(bottle.labelSize) : t('admin:sizeMissing'),
                  })}
                </p>
              ))}
            </div>
          )}
          <ChatThread entries={talk} waiting={awaitsAnswer(idea)} language={pageLanguage()} />
          {newest && (
            <div className="admin-idea-decide">
              <label htmlFor={feedbackId}>{t('admin:ideaFeedback')}</label>
              <textarea
                id={feedbackId}
                aria-describedby={feedbackHintId}
                rows={3}
                maxLength={MAX_MESSAGE_LENGTH}
                value={comment}
                onChange={(event) => {
                  setComment(event.target.value);
                }}
              />
              <p id={feedbackHintId} className="editor-hint">
                {t(idea.status === 'approved' ? 'admin:ideaImproveHint' : 'admin:ideaFeedbackHint')}
              </p>
              <div className="admin-actions">
                <button type="button" aria-disabled={saving} onClick={() => void sendMessage()}>
                  {t('admin:chatSend')}
                </button>
                {(pending || idea.status === 'approved') && (
                  <button
                    type="button"
                    aria-disabled={saving}
                    onClick={() => void decide('revision_requested')}
                  >
                    {t('admin:ideaRevise')}
                  </button>
                )}
                {pending && (
                  <button
                    type="button"
                    aria-disabled={saving}
                    onClick={() => void decide('rejected')}
                  >
                    {t('admin:ideaReject')}
                  </button>
                )}
              </div>
            </div>
          )}
          {saving && <p role="status">{t('admin:ideaSaving')}</p>}
          {(status.kind === 'error' || status.kind === 'notice') && (
            <p role="alert" className="admin-error">
              {status.message}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}

function IdeaPreview({
  src,
  design,
  alt,
  caption,
}: {
  src: string | null;
  design: Design;
  alt: string;
  caption: string;
}) {
  const { widthMm, heightMm } = design.labelSize;
  return (
    <figure>
      <span
        className="admin-idea-preview"
        style={{ aspectRatio: `${String(widthMm)} / ${String(heightMm)}` }}
      >
        {src && <img src={src} alt={alt} />}
      </span>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function CheckResult({ check }: { check: Check | undefined }) {
  const t = useT();
  if (!check) return <p role="status">{t('admin:ideaChecking')}</p>;
  if (check.kind === 'failed') {
    return (
      <p role="alert" className="admin-error">
        {t('admin:ideaCheckFailed', { details: check.details })}
      </p>
    );
  }
  const { issues } = check.result;
  if (issues.length === 0) return <p className="admin-idea-passed">{t('admin:ideaPassed')}</p>;
  const labels = [...new Set(issues.map((issue) => issueLabelKey(issue.code)))];
  return (
    <div className="admin-idea-failed">
      <p>{t('admin:ideaFailed', { count: issues.length })}</p>
      <ul>
        {labels.map((label) => (
          <li key={label}>{t(label)}</li>
        ))}
      </ul>
      <details>
        <summary>{t('admin:ideaTechnical')}</summary>
        <ul>
          {issues.map((issue, index) => (
            <li key={index}>
              <code>{issue.message}</code>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

// One draft from Claude, opened in the "Drafts" tab's side panel (docs/specs/admin.md, "Drafts
// from Claude"; the project owner, 2026-12-26): the picture, as designed or with long texts, its
// earlier versions, and the three actions: Approve (one click, the rest under "More options"),
// Ask for changes, Discard. A question to Claude is a small extra. Nothing is decided by a message.
import { useEffect, useId, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import type { Design } from '../model/schema';
import { LazyBottlePreview } from '../preview/LazyBottlePreview';
import {
  createTemplate,
  saveFailureText,
  saveTemplate,
  setBottleTemplates,
  TemplateNotLinkedError,
  type AdminBottle,
} from './api';
import { ChatThread } from './ChatThread';
import { DeleteIdea } from './DeleteIdea';
import { errorText } from './errorText';
import { CrossIcon, WithIcon } from './icons';
import {
  appendMessage,
  awaitsAnswer,
  ChatFullError,
  conversation,
  isNewestVersion,
  MAX_MESSAGE_LENGTH,
} from './ideaChat';
import type { IdeaCheckResult } from './ideaCheck';
import { earlierVersions, ideaTexts, pageLanguage } from './ideaInbox';
import {
  currentTemplate,
  ideaBottles,
  ideaTitle,
  issueLabelKey,
  localDate,
  sizeText,
  type ShopTemplate,
} from './ideaReview';
import { printBottle } from './print';
import { RecreateIdea } from './RecreateIdea';
import { decideIdea, type TemplateIdea, type TemplateRequest } from './templateIdeas';

export type Check = { kind: 'done'; result: IdeaCheckResult } | { kind: 'failed'; details: string };

type Status =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'error'; message: string }
  /** Done, with something the shop owner must still do. */
  | { kind: 'notice'; message: string };

/** What the one text field is for. */
type Writing = 'change' | 'discard' | 'ask' | null;

export interface IdeaPanelProps {
  idea: TemplateIdea;
  request: TemplateRequest | undefined;
  /** All ideas: the other versions of this one among them. */
  ideas: readonly TemplateIdea[];
  requests: readonly TemplateRequest[];
  bottles: AdminBottle[];
  checks: Record<string, Check>;
  shopTemplates: readonly ShopTemplate[];
  onClose: () => void;
  onSending: () => void;
  onChanged: (idea: TemplateIdea) => void;
  onDeleted: (ids: string[], title: string) => void;
  onRequested: (request: TemplateRequest) => void;
  onTemplateIds: (bottleId: string, ids: string[]) => void;
  onTemplateSaved: (template: ShopTemplate) => void;
}

export function IdeaPanel({
  idea,
  request,
  ideas,
  requests,
  bottles,
  checks,
  shopTemplates,
  onClose,
  onSending,
  onChanged,
  onDeleted,
  onRequested,
  onTemplateIds,
  onTemplateSaved,
}: IdeaPanelProps) {
  const t = useT();
  const titleId = useId();
  const nameId = useId();
  const textId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const language = pageLanguage();
  const title = ideaTitle(idea.details, language);
  const texts = ideaTexts(idea.details, language);
  const check = checks[idea.id];
  const current = currentTemplate(idea, ideas, shopTemplates);
  const { fitting, resized } = ideaBottles(idea, request, bottles);
  const older = earlierVersions(idea, ideas);
  const newest = isNewestVersion(idea, ideas);
  const pending = idea.status === 'pending_review';
  const approved = idea.status === 'approved';
  const passed = check?.kind === 'done' && check.result.issues.length === 0;

  const [shown, setShown] = useState<{ id: string; stress: boolean }>({
    id: idea.id,
    stress: false,
  });
  const [showBottle, setShowBottle] = useState(false);
  const [keepBoth, setKeepBoth] = useState(false);
  const replaced = keepBoth ? null : current;
  const [typedName, setName] = useState<string | null>(null);
  const name = typedName ?? replaced?.template.name ?? title;
  const [ticked, setTicked] = useState<ReadonlySet<string>>(
    () => new Set(fitting.filter((choice) => choice.requested).map((choice) => choice.bottle.id)),
  );
  const [writing, setWriting] = useState<Writing>(null);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  // A template already made from this idea (when only recording the decision failed).
  const [createdId, setCreatedId] = useState<string | null>(null);
  const saving = status.kind === 'saving';
  const offeredOn = bottles
    .filter((bottle) => current && bottle.templateIds.includes(current.template.id))
    .map((bottle) => bottle.name);
  const previewBottle =
    fitting.find((choice) => ticked.has(choice.bottle.id))?.bottle ?? fitting[0]?.bottle;

  // Opened: the keyboard goes on in the panel.
  useEffect(() => {
    heading.current?.focus();
  }, []);

  function toggle(id: string) {
    setTicked((before) => {
      const next = new Set(before);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /** The new version in place of its label, which keeps its bottles, then the decision. */
  async function replace(template: ShopTemplate) {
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
      await decideIdea(idea.id, { ...decision, comment: '' });
    } catch (error) {
      const details = errorText(error);
      setStatus({ kind: 'error', message: t('admin:ideaDecisionFailed', { details }) });
      return;
    }
    setStatus({
      kind: 'notice',
      message:
        offeredOn.length > 0
          ? t('admin:draftApprovedOn', { bottles: offeredOn.join(', ') })
          : t('admin:draftApprovedNowhere'),
    });
    onTemplateSaved({ ...template, name: templateName, design });
    onChanged({ ...idea, ...decision, comment: null });
  }

  /** A new Label template on the ticked bottles, then the decision. */
  async function add() {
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
      await decideIdea(idea.id, { status: 'approved', comment: '', decidedAt, templateId });
    } catch (error) {
      setStatus({
        kind: 'error',
        message: t('admin:ideaDecisionFailed', { details: errorText(error) }),
      });
      return;
    }
    const on = chosen.filter((bottle) => !notLinked.includes(bottle.name)).map((each) => each.name);
    setStatus(
      notLinked.length > 0
        ? {
            kind: 'notice',
            message: t('admin:ideaNotLinked', {
              name: templateName,
              bottles: notLinked.join(', '),
            }),
          }
        : { kind: 'notice', message: t('admin:draftApprovedOn', { bottles: on.join(', ') }) },
    );
    onTemplateSaved({
      id: templateId,
      handle: idea.details.id,
      name: templateName,
      design: { ...idea.design, bottleId: first.shape },
    });
    onChanged({ ...idea, status: 'approved', comment: null, decidedAt, templateId });
  }

  function approve() {
    if (saving || !passed) return;
    void (replaced ? replace(replaced.template) : add());
  }

  /** "Ask for changes" or "Discard": a change says what, a discarded draft may say why. */
  async function decide(decision: 'revision_requested' | 'rejected') {
    if (saving) return;
    // Nothing new to add: the shop owner's last message says what.
    const comment =
      text.trim() || (decision === 'revision_requested' ? (idea.chatShop?.at(-1)?.text ?? '') : '');
    if (decision === 'revision_requested' && comment === '') {
      setStatus({ kind: 'error', message: t('admin:draftNeedsChange') });
      return;
    }
    setStatus({ kind: 'saving' });
    onSending();
    const decidedAt = localDate();
    try {
      await decideIdea(idea.id, { status: decision, comment, decidedAt });
    } catch (error) {
      setStatus({ kind: 'error', message: t('admin:saveFailed', { details: errorText(error) }) });
      return;
    }
    setStatus({ kind: 'idle' });
    setText('');
    setWriting(null);
    onChanged({ ...idea, status: decision, comment: comment || null, decidedAt });
  }

  /** A question to Claude: decides nothing. */
  async function ask() {
    if (saving) return;
    if (text.trim() === '') {
      setStatus({ kind: 'error', message: t('admin:chatEmpty') });
      return;
    }
    setStatus({ kind: 'saving' });
    onSending();
    try {
      const message = { at: new Date().toISOString(), text };
      const chatShop = await appendMessage(idea.id, 'shop', message);
      setText('');
      setWriting(null);
      setStatus({ kind: 'idle' });
      onChanged({ ...idea, chatShop });
    } catch (error) {
      const details = errorText(error);
      let message = t('admin:saveFailed', { details });
      if (error instanceof ChatFullError) message = t('admin:chatFull');
      // Shopify names the field when the shop's definition does not have it yet.
      else if (details.includes('chat_shop')) message = t('admin:chatSetup');
      setStatus({ kind: 'error', message });
    }
  }

  function write(next: Writing) {
    setStatus({ kind: 'idle' });
    setWriting(writing === next ? null : next);
  }

  const picture = ideas.find((each) => each.id === shown.id) ?? idea;
  const pictureCheck = checks[picture.id];
  const src =
    pictureCheck?.kind === 'done'
      ? shown.stress
        ? pictureCheck.result.stressPreview
        : pictureCheck.result.preview
      : null;
  const bottleNames = (request?.bottleIds ?? []).flatMap((id) => {
    const bottle = bottles.find((each) => each.id === id);
    return bottle ? [bottle.name] : [];
  });

  return (
    <aside className="admin-family admin-draft" aria-labelledby={titleId}>
      <div className="admin-page-head">
        <h3 id={titleId} ref={heading} tabIndex={-1}>
          {title}
        </h3>
        <button type="button" onClick={onClose}>
          <WithIcon icon={<CrossIcon />}>{t('admin:close')}</WithIcon>
        </button>
      </div>
      <p className="editor-hint">
        {[
          bottleNames.join(', '),
          sizeText(idea.design.labelSize),
          idea.details.version > 1 && t('admin:draftVersion', { version: idea.details.version }),
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
      <DraftPicture
        src={src}
        design={picture.design}
        alt={`${title}: ${t(shown.stress ? 'admin:ideaStressPreview' : 'admin:ideaPreview')}${
          picture.id === idea.id
            ? ''
            : ` (${t('admin:draftVersion', { version: picture.details.version })})`
        }`}
      />
      <div role="group" aria-label={t('admin:draftView')} className="admin-chips">
        {([false, true] as const).map((stress) => (
          <button
            key={String(stress)}
            type="button"
            aria-pressed={shown.stress === stress}
            onClick={() => {
              setShown({ ...shown, stress });
            }}
          >
            {t(stress ? 'admin:ideaStressPreview' : 'admin:ideaPreview')}
          </button>
        ))}
      </div>
      {older.length > 0 && (
        <div role="group" aria-label={t('admin:draftHistory')} className="admin-draft-history">
          <span>{t('admin:draftHistory')}</span>
          {[idea, ...older].map((version) => {
            const versionCheck = checks[version.id];
            return (
              <button
                key={version.id}
                type="button"
                aria-pressed={shown.id === version.id}
                onClick={() => {
                  setShown({ ...shown, id: version.id });
                }}
              >
                {versionCheck?.kind === 'done' && <img src={versionCheck.result.preview} alt="" />}
                <span>
                  {version.id === idea.id
                    ? t('admin:draftNewest')
                    : t('admin:draftVersion', { version: version.details.version })}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <CheckResult check={check} />
      <p>{texts.description}</p>
      <Decision idea={idea} ideas={ideas} />
      {resized.map((bottle) => (
        <p key={bottle.id} className="editor-hint">
          {t('admin:ideaResized', {
            name: bottle.name,
            size: sizeText(idea.design.labelSize),
            now: bottle.labelSize ? sizeText(bottle.labelSize) : t('admin:sizeMissing'),
          })}
        </p>
      ))}
      {pending && newest && check?.kind === 'done' && (
        <div className="admin-idea-decide">
          {!passed && <p className="editor-hint">{t('admin:ideaCannotApprove')}</p>}
          {passed && !replaced && fitting.length === 0 && (
            <p className="editor-hint">{t('admin:ideaNoFittingBottle')}</p>
          )}
          {passed && (replaced || fitting.length > 0) && (
            <>
              <p className="editor-hint">
                {replaced
                  ? offeredOn.length > 0
                    ? t('admin:ideaReplaceHint', { bottles: offeredOn.join(', ') })
                    : t('admin:ideaReplaceNowhere')
                  : t('admin:draftAddHint', {
                      bottles: fitting
                        .filter((choice) => ticked.has(choice.bottle.id))
                        .map((choice) => choice.bottle.name)
                        .join(', '),
                    })}
              </p>
              {replaced?.changed && <p className="editor-hint">{t('admin:ideaReplaceChanged')}</p>}
              <button
                type="button"
                className="export-primary"
                aria-disabled={saving}
                onClick={approve}
              >
                {replaced ? t('admin:ideaReplaceConfirm') : t('admin:draftApprove')}
              </button>
              <details className="admin-draft-options">
                <summary>{t('admin:draftOptions')}</summary>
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
                {!replaced && (
                  <fieldset>
                    <legend>{t('admin:ideaBottles')}</legend>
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
                )}
              </details>
            </>
          )}
        </div>
      )}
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
      {request && (
        <p className="editor-hint">
          {t('admin:draftFromRequest', { date: request.requestedAt.slice(0, 10) })}{' '}
          {/* The shop owner's own words. */}
          <q>{request.brief}</q>
        </p>
      )}
      <ChatThread
        entries={conversation(idea, ideas)}
        waiting={awaitsAnswer(idea)}
        language={language}
      />
      {newest && (
        <div className="admin-draft-actions">
          <div className="admin-actions">
            {(pending || approved) && (
              <button
                type="button"
                aria-expanded={writing === 'change'}
                onClick={() => {
                  write('change');
                }}
              >
                {t('admin:draftChange')}
              </button>
            )}
            {pending && (
              <button
                type="button"
                aria-expanded={writing === 'discard'}
                onClick={() => {
                  write('discard');
                }}
              >
                {t('admin:draftDiscard')}
              </button>
            )}
            <button
              type="button"
              className="admin-link-button"
              aria-expanded={writing === 'ask'}
              onClick={() => {
                write('ask');
              }}
            >
              {t('admin:draftAsk')}
            </button>
          </div>
          {writing !== null && (
            <div className="admin-idea-decide">
              <label htmlFor={textId}>{t(WRITING[writing].label)}</label>
              <textarea
                id={textId}
                rows={3}
                maxLength={MAX_MESSAGE_LENGTH}
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                }}
              />
              <p className="editor-hint">
                {t(
                  writing === 'change' && approved
                    ? 'admin:draftChangeLive'
                    : WRITING[writing].hint,
                )}
              </p>
              <button
                type="button"
                aria-disabled={saving}
                onClick={() => {
                  if (writing === 'ask') void ask();
                  else void decide(writing === 'change' ? 'revision_requested' : 'rejected');
                }}
              >
                {t(WRITING[writing].send)}
              </button>
            </div>
          )}
        </div>
      )}
      {approved && (
        <RecreateIdea
          idea={idea}
          title={title}
          requests={requests}
          bottles={bottles}
          onRequested={onRequested}
        />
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
      {saving && <p role="status">{t('admin:ideaSaving')}</p>}
      {status.kind === 'notice' && <p role="status">{status.message}</p>}
      {status.kind === 'error' && (
        <p role="alert" className="admin-error">
          {status.message}
        </p>
      )}
    </aside>
  );
}

const WRITING = {
  change: {
    label: 'admin:draftChangeLabel',
    hint: 'admin:draftChangeHint',
    send: 'admin:draftChangeSend',
  },
  discard: {
    label: 'admin:draftDiscardLabel',
    hint: 'admin:draftDiscardHint',
    send: 'admin:draftDiscardSend',
  },
  ask: { label: 'admin:draftAskLabel', hint: 'admin:draftAskHint', send: 'admin:chatSend' },
} as const;

/** What was decided, in words, and what it means for the label in the shop. */
function Decision({ idea, ideas }: { idea: TemplateIdea; ideas: readonly TemplateIdea[] }) {
  const t = useT();
  const date = idea.decidedAt ?? '';
  if (idea.status === 'approved')
    return <p className="admin-idea-decision">{t('admin:ideaApproved', { date })}</p>;
  if (idea.status === 'rejected')
    return (
      <p className="admin-idea-decision">
        {idea.comment
          ? t('admin:ideaRejected', { date, comment: idea.comment })
          : t('admin:draftDiscarded', { date })}
      </p>
    );
  if (idea.status !== 'revision_requested') return null;
  const replacedSince = ideas.some(
    (each) =>
      each.details.id === idea.details.id &&
      each.details.version > idea.details.version &&
      each.status === 'approved',
  );
  return (
    <>
      <p className="admin-idea-decision">
        {t('admin:ideaRevisionRequested', { date, comment: idea.comment ?? '' })}
      </p>
      {idea.templateId !== null && !replacedSince && (
        <p className="editor-hint">{t('admin:ideaStillOffered')}</p>
      )}
    </>
  );
}

/** A draft's picture at its label's proportions; empty while it is drawn. */
export function DraftPicture({
  src,
  design,
  alt,
}: {
  src: string | null;
  design: Design;
  alt: string;
}) {
  const { widthMm, heightMm } = design.labelSize;
  return (
    <span
      className="admin-idea-preview"
      style={{ aspectRatio: `${String(widthMm)} / ${String(heightMm)}` }}
    >
      {src && <img src={src} alt={alt} />}
    </span>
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

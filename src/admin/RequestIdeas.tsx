// "Ask Claude for drafts" (docs/specs/admin.md, "Asking for drafts"; the project owner,
// 2026-12-26): three steps. What for (an occasion and the shop owner's own words), for which
// bottles (only bottles with a label size: drafts are made at exactly that size) and how many.
// The page says what Claude will make. Saved as a "Template request" entry.
import { useId, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { BottleSilhouette } from '../templates/BottleSilhouette';
import { OCCASIONS, type Occasion } from '../templates/occasions';
import type { AdminBottle } from './api';
import { bottlePicture } from './bottlePicture';
import { errorText } from './errorText';
import { pageLanguage } from './ideaInbox';
import { sizeText } from './ideaReview';
import {
  createTemplateRequest,
  DEFAULT_IDEAS_PER_REQUEST,
  MAX_BRIEF_LENGTH,
  MAX_IDEAS_PER_REQUEST,
  sizeGroups,
} from './templateIdeas';

type Status =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'invalid'; message: string }
  | { kind: 'failed'; details: string };

interface RequestIdeasProps {
  bottles: AdminBottle[];
  /** The bottle it was opened for (chosen at first). */
  bottleId: string | null;
  /** What the description starts with. */
  brief: string;
  backLabel: string;
  onBack: () => void;
  onShowIdeas: () => void;
}

const COUNTS = Array.from({ length: MAX_IDEAS_PER_REQUEST }, (_, index) => index + 1);
/** The occasions to start from: those of the shop's step 1, without "More templates". */
const CHOICES = (Object.keys(OCCASIONS) as Occasion[]).filter((occasion) => occasion !== 'more');
/** Room for the occasion's name in front of the shop owner's words. */
const OCCASION_ROOM = 60;

export function RequestIdeas({
  bottles,
  bottleId,
  brief: firstBrief,
  backLabel,
  onBack,
  onShowIdeas,
}: RequestIdeasProps) {
  const t = useT();
  const briefId = useId();
  const briefHintId = useId();
  const countId = useId();
  const bottlesHintId = useId();
  const [occasion, setOccasion] = useState<Occasion | null>(null);
  const [brief, setBrief] = useState(firstBrief);
  const [count, setCount] = useState(DEFAULT_IDEAS_PER_REQUEST);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(
    () => new Set(bottleId === null ? [] : [bottleId]),
  );
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const picked = bottles.filter((bottle) => bottle.labelSize && chosen.has(bottle.id));
  const { groups } = sizeGroups(picked);

  function toggle(id: string) {
    if (status.kind === 'invalid') setStatus({ kind: 'idle' });
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  /** What Claude reads: the occasion's name, then the shop owner's words. */
  function fullBrief(): string {
    const name = occasion ? t(`library:occasions.${occasion}`) : '';
    const words = brief.trim();
    return name && words ? `${name}: ${words}` : name || words;
  }

  async function send() {
    if (status.kind === 'sending') return;
    const text = fullBrief();
    if (text === '') {
      setStatus({ kind: 'invalid', message: t('admin:requestNeedsBrief') });
      return;
    }
    if (picked.length === 0) {
      setStatus({ kind: 'invalid', message: t('admin:requestNeedsBottle') });
      return;
    }
    setStatus({ kind: 'sending' });
    try {
      await createTemplateRequest({
        brief: text,
        bottleIds: picked.map((bottle) => bottle.id),
        ideaCount: count,
        requestedAt: new Date().toISOString(),
      });
      setStatus({ kind: 'sent' });
    } catch (error) {
      setStatus({ kind: 'failed', details: errorText(error) });
    }
  }

  return (
    <section className="admin-panel admin-request">
      <button type="button" className="admin-back" onClick={onBack}>
        ← {backLabel}
      </button>
      <h2>{t('admin:requestIdeas')}</h2>
      {status.kind === 'sent' ? (
        <>
          <p role="status">{t('admin:requestSaved')}</p>
          <div className="admin-actions">
            <button type="button" onClick={onShowIdeas}>
              {t('admin:ideasOpen')}
            </button>
          </div>
        </>
      ) : (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <fieldset className="admin-request-step">
            <legend>{t('admin:requestStepWhat')}</legend>
            <div role="group" aria-label={t('admin:requestOccasion')} className="admin-chips">
              {CHOICES.map((each) => (
                <button
                  key={each}
                  type="button"
                  aria-pressed={occasion === each}
                  onClick={() => {
                    if (status.kind === 'invalid') setStatus({ kind: 'idle' });
                    setOccasion(occasion === each ? null : each);
                  }}
                >
                  {t(`library:occasions.${each}`)}
                </button>
              ))}
            </div>
            <label htmlFor={briefId}>{t('admin:requestBrief')}</label>
            <textarea
              id={briefId}
              aria-describedby={briefHintId}
              rows={3}
              maxLength={MAX_BRIEF_LENGTH - OCCASION_ROOM}
              value={brief}
              onChange={(event) => {
                if (status.kind === 'invalid') setStatus({ kind: 'idle' });
                setBrief(event.target.value);
              }}
            />
            <p id={briefHintId} className="editor-hint">
              {t('admin:requestBriefHint')}
            </p>
          </fieldset>
          <fieldset className="admin-request-step" aria-describedby={bottlesHintId}>
            <legend>{t('admin:requestStepBottles')}</legend>
            <p id={bottlesHintId} className="editor-hint">
              {t('admin:requestBottlesHint')}
            </p>
            <div className="admin-request-bottles">
              {bottles.map((bottle) => {
                const picture = bottlePicture(bottle);
                return (
                  <label key={bottle.id} className="admin-request-bottle">
                    <input
                      type="checkbox"
                      disabled={!bottle.labelSize}
                      checked={Boolean(bottle.labelSize) && chosen.has(bottle.id)}
                      onChange={() => {
                        toggle(bottle.id);
                      }}
                    />
                    {picture && (
                      <span className="admin-shelf-bottle" aria-hidden="true">
                        <BottleSilhouette {...picture} />
                      </span>
                    )}
                    {/* The bottle's name is the shop's own text. */}
                    <span>
                      {bottle.name}
                      <span className="admin-request-size">
                        {' '}
                        {bottle.labelSize
                          ? `(${sizeText(bottle.labelSize)})`
                          : t('admin:requestNoSize')}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <fieldset className="admin-request-step">
            <legend>{t('admin:requestStepCount')}</legend>
            <label htmlFor={countId}>{t('admin:requestCount')}</label>
            <select
              id={countId}
              value={count}
              onChange={(event) => {
                setCount(Number(event.target.value));
              }}
            >
              {COUNTS.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </fieldset>
          <p className="admin-request-summary" aria-live="polite">
            {groups.length === 0
              ? t('admin:requestSummaryNone')
              : t(groups.length === 1 ? 'admin:requestSummary' : 'admin:requestSummaryEach', {
                  count,
                  total: count * groups.length,
                  groups: new Intl.ListFormat(pageLanguage(), { type: 'conjunction' }).format(
                    groups.map(
                      (group) =>
                        `${group.bottles.map((bottle) => bottle.name).join(', ')} (${sizeText(group.labelSize)})`,
                    ),
                  ),
                })}
          </p>
          {status.kind === 'invalid' && (
            <p role="alert" className="admin-error">
              {status.message}
            </p>
          )}
          {status.kind === 'failed' && (
            <p role="alert" className="admin-error">
              {t('admin:saveFailed', { details: status.details })}
            </p>
          )}
          <div className="admin-actions">
            <button
              type="submit"
              className="export-primary"
              aria-disabled={status.kind === 'sending'}
            >
              {status.kind === 'sending' ? t('admin:requestSending') : t('admin:requestSend')}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

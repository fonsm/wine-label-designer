// "Ask Claude for ideas" (docs/specs/admin.md, "Template ideas"): the shop owner describes the
// labels, chooses how many ideas and for which bottles (only bottles with a label size: ideas are
// made at exactly that size). Saved as a "Template request" entry; Claude Code makes the ideas.
import { useId, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import type { AdminBottle } from './api';
import { errorText } from './errorText';
import { sizeText } from './ideaReview';
import {
  createTemplateRequest,
  DEFAULT_IDEAS_PER_REQUEST,
  MAX_BRIEF_LENGTH,
  MAX_IDEAS_PER_REQUEST,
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
  const [brief, setBrief] = useState(firstBrief);
  const [count, setCount] = useState(DEFAULT_IDEAS_PER_REQUEST);
  const [chosen, setChosen] = useState<ReadonlySet<string>>(
    () => new Set(bottleId === null ? [] : [bottleId]),
  );
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  function toggle(id: string) {
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function send() {
    if (status.kind === 'sending') return;
    if (brief.trim() === '') {
      setStatus({ kind: 'invalid', message: t('admin:requestNeedsBrief') });
      return;
    }
    const bottleIds = bottles
      .filter((bottle) => bottle.labelSize && chosen.has(bottle.id))
      .map((bottle) => bottle.id);
    if (bottleIds.length === 0) {
      setStatus({ kind: 'invalid', message: t('admin:requestNeedsBottle') });
      return;
    }
    setStatus({ kind: 'sending' });
    try {
      await createTemplateRequest({
        brief,
        bottleIds,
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
          <label htmlFor={briefId}>{t('admin:requestBrief')}</label>
          <textarea
            id={briefId}
            aria-describedby={briefHintId}
            rows={4}
            maxLength={MAX_BRIEF_LENGTH}
            value={brief}
            onChange={(event) => {
              setBrief(event.target.value);
            }}
          />
          <p id={briefHintId} className="editor-hint">
            {t('admin:requestBriefHint')}
          </p>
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
          <fieldset aria-describedby={bottlesHintId}>
            <legend>{t('admin:requestBottles')}</legend>
            <p id={bottlesHintId} className="editor-hint">
              {t('admin:requestBottlesHint')}
            </p>
            {bottles.map((bottle) => (
              <label key={bottle.id} className="admin-check">
                <input
                  type="checkbox"
                  disabled={!bottle.labelSize}
                  checked={Boolean(bottle.labelSize) && chosen.has(bottle.id)}
                  onChange={() => {
                    toggle(bottle.id);
                  }}
                />
                {/* The bottle's name is the shop's own text. */}
                {bottle.labelSize
                  ? `${bottle.name} (${sizeText(bottle.labelSize)})`
                  : t('admin:requestBottleNoSize', { name: bottle.name })}
              </label>
            ))}
          </fieldset>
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

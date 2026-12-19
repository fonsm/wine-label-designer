// "Recreate for other bottles" on an approved idea (docs/specs/admin.md, "Template ideas"): the
// shop owner ticks bottles with another label size; saved as a "Template request" that names the
// idea (`source_idea`). Claude Code lays the same design out again, once for each label size.
import { useId, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import type { AdminBottle } from './api';
import { errorText } from './errorText';
import { recreateBottles, sizeText } from './ideaReview';
import {
  createTemplateRequest,
  MAX_BRIEF_LENGTH,
  type TemplateIdea,
  type TemplateRequest,
} from './templateIdeas';

type Status =
  | { kind: 'closed' }
  | { kind: 'open' }
  | { kind: 'sending' }
  | { kind: 'sent' }
  | { kind: 'error'; message: string };

interface RecreateIdeaProps {
  idea: TemplateIdea;
  /** The idea's title in the page's language. */
  title: string;
  requests: readonly TemplateRequest[];
  bottles: readonly AdminBottle[];
  onRequested: (request: TemplateRequest) => void;
}

export function RecreateIdea({ idea, title, requests, bottles, onRequested }: RecreateIdeaProps) {
  const t = useT();
  const hintId = useId();
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [status, setStatus] = useState<Status>({ kind: 'closed' });
  const choices = recreateBottles(idea, requests, bottles);
  const sending = status.kind === 'sending';

  function toggle(id: string) {
    if (status.kind === 'error') setStatus({ kind: 'open' });
    setChosen((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function send() {
    if (sending) return;
    const bottleIds = choices
      .filter(({ bottle }) => bottle.labelSize && chosen.has(bottle.id))
      .map(({ bottle }) => bottle.id);
    if (bottleIds.length === 0) {
      setStatus({ kind: 'error', message: t('admin:requestNeedsBottle') });
      return;
    }
    setStatus({ kind: 'sending' });
    const input = {
      brief: t('admin:recreateBrief', { title }).slice(0, MAX_BRIEF_LENGTH),
      bottleIds,
      ideaCount: 1,
      requestedAt: new Date().toISOString(),
      sourceIdeaId: idea.id,
    };
    try {
      const id = await createTemplateRequest(input);
      setChosen(new Set());
      setStatus({ kind: 'sent' });
      onRequested({ ...input, id, handle: id, status: 'open', note: null });
    } catch (error) {
      const details = errorText(error);
      setStatus({
        kind: 'error',
        // Shopify names the field when the shop's definition does not have it yet.
        message: details.includes('source_idea')
          ? t('admin:recreateSetup')
          : t('admin:saveFailed', { details }),
      });
    }
  }

  if (status.kind === 'closed' || status.kind === 'sent') {
    return (
      <>
        {status.kind === 'sent' && <p role="status">{t('admin:recreateSent')}</p>}
        <div className="admin-actions">
          <button
            type="button"
            onClick={() => {
              setStatus({ kind: 'open' });
            }}
          >
            {t('admin:recreate')}
          </button>
        </div>
      </>
    );
  }
  return (
    <form
      className="admin-idea-decide"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <fieldset aria-describedby={hintId}>
        <legend>{t('admin:recreate')}</legend>
        <p id={hintId} className="editor-hint">
          {choices.length > 0 ? t('admin:recreateHint') : t('admin:recreateNone')}
        </p>
        {choices.map(({ bottle, asked }) => {
          // The bottle's name is the shop's own text.
          const name = bottle.labelSize
            ? `${bottle.name} (${sizeText(bottle.labelSize)})`
            : t('admin:requestBottleNoSize', { name: bottle.name });
          return (
            <label key={bottle.id} className="admin-check">
              <input
                type="checkbox"
                disabled={!bottle.labelSize}
                checked={chosen.has(bottle.id)}
                onChange={() => {
                  toggle(bottle.id);
                }}
              />
              {asked ? t('admin:recreateAsked', { bottle: name }) : name}
            </label>
          );
        })}
      </fieldset>
      {status.kind === 'error' && (
        <p role="alert" className="admin-error">
          {status.message}
        </p>
      )}
      <div className="admin-actions">
        {choices.length > 0 && (
          <button type="submit" className="export-primary" aria-disabled={sending}>
            {sending ? t('admin:requestSending') : t('admin:recreateSend')}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (!sending) setStatus({ kind: 'closed' });
          }}
        >
          {t('admin:recreateCancel')}
        </button>
      </div>
    </form>
  );
}

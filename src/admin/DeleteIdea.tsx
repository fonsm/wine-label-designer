// "Delete" on a rejected idea (docs/specs/admin.md, "Deleting a rejected idea"): asks first, then
// deletes the idea and its earlier versions from the shop for good.
import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { DeleteIcon, WithIcon } from './icons';
import { errorText } from './errorText';
import { deleteIdea, versionToRestore, type TemplateIdea } from './templateIdeas';

type Status = { kind: 'idle' | 'asking' | 'deleting' } | { kind: 'failed'; details: string };

export function DeleteIdea({
  idea,
  ideas,
  title,
  onSending,
  onRestored,
  onDeleted,
}: {
  idea: TemplateIdea;
  /** The request's ideas, with the other versions of this one. */
  ideas: readonly TemplateIdea[];
  title: string;
  onSending: () => void;
  /** An earlier version whose label is in the shop stays, approved again. */
  onRestored: (idea: TemplateIdea) => void;
  onDeleted: (ids: string[], title: string) => void;
}) {
  const t = useT();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const open = status.kind !== 'idle';
  const wasOpen = useRef(false);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);

  // The button that was clicked is gone: the keyboard goes on at the question, or back.
  useEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    (open ? cancelButton : deleteButton).current?.focus();
  }, [open]);

  async function remove() {
    if (status.kind === 'deleting') return;
    setStatus({ kind: 'deleting' });
    onSending();
    try {
      const ids = await deleteIdea(idea, ideas);
      const restored = versionToRestore(idea, ideas);
      if (restored) onRestored(restored);
      onDeleted(ids, title);
    } catch (error) {
      setStatus({ kind: 'failed', details: errorText(error) });
    }
  }

  if (!open) {
    return (
      <div className="admin-actions">
        <button
          ref={deleteButton}
          type="button"
          onClick={() => {
            setStatus({ kind: 'asking' });
          }}
        >
          <WithIcon icon={<DeleteIcon />}>{t('admin:ideaDelete')}</WithIcon>
        </button>
      </div>
    );
  }
  return (
    <div className="admin-idea-decide">
      <p className="editor-hint">{t('admin:ideaDeleteHint')}</p>
      <div className="admin-actions">
        <button
          type="button"
          aria-disabled={status.kind === 'deleting'}
          onClick={() => void remove()}
        >
          {t('admin:ideaDeleteConfirm')}
        </button>
        <button
          ref={cancelButton}
          type="button"
          aria-disabled={status.kind === 'deleting'}
          onClick={() => {
            if (status.kind !== 'deleting') setStatus({ kind: 'idle' });
          }}
        >
          {t('admin:cancel')}
        </button>
      </div>
      {status.kind === 'deleting' && <p role="status">{t('admin:ideaDeleting')}</p>}
      {status.kind === 'failed' && (
        <p role="alert" className="admin-error">
          {t('admin:ideaDeleteFailed', { details: status.details })}
        </p>
      )}
    </div>
  );
}

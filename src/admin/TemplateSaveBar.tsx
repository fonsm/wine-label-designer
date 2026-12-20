// The bar of both template editors (label and collar templates): back to the bottle, the
// template's name, the editor's own fields, "Save in the shop" and what saving did. Saving is
// storeTemplate (api.ts): it creates, updates, and links a template the bottle refused before.
import { useId, useState, type ReactNode } from 'react';
import { useT } from '../i18n/I18nContext';
import type { Occasion } from '../templates/occasions';
import {
  TemplateNotLinkedError,
  saveFailureText,
  storeTemplate,
  type AdminBottle,
  type AdminTemplate,
  type TemplateKind,
} from './api';

type Status =
  | { kind: 'idle' }
  | { kind: 'saving' }
  /** `watched`: what was saved; "Saved" shows only while it is unchanged. */
  | { kind: 'saved'; watched: readonly unknown[] }
  | { kind: 'failed'; message: string };

export interface TemplateSaving {
  name: string;
  rename: (name: string) => void;
  status: Status;
  /** Saves this design (as the shop stores it) under the template's name. */
  save: (design: unknown) => Promise<void>;
  /** Shows a failure found before saving (the design cannot be stored). */
  fail: (message: string) => void;
}

const same = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((value, index) => Object.is(value, b[index]));

/**
 * Saving a template of a kind for the bottle. `watched`: what the editor changes (the design, and
 * for a collar template its colour); a change after saving takes "Saved" away.
 */
export function useTemplateSaving({
  bottle,
  kind,
  template,
  defaultName,
  occasion = null,
  watched,
  onTemplateIds,
}: {
  bottle: AdminBottle;
  kind: TemplateKind;
  template: AdminTemplate | null;
  defaultName: string;
  /** The occasion a new label template starts with. */
  occasion?: Occasion | null;
  watched: readonly unknown[];
  /** A new template was linked: the bottle's new list of its kind. */
  onTemplateIds: (ids: string[]) => void;
}): TemplateSaving {
  const t = useT();
  const [name, setName] = useState(template?.name ?? defaultName);
  // A template the bottle refused (created, but not linked) is linked when saved again.
  const [saved, setSaved] = useState<{ id: string; linked: boolean } | null>(
    template ? { id: template.id, linked: true } : null,
  );
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function save(design: unknown) {
    if (status.kind === 'saving') return;
    const snapshot = watched;
    setStatus({ kind: 'saving' });
    try {
      const stored = await storeTemplate(
        bottle,
        kind,
        saved,
        name.trim() || defaultName,
        design,
        undefined,
        occasion,
      );
      setSaved({ id: stored.id, linked: true });
      if (stored.ids) onTemplateIds(stored.ids);
      setStatus({ kind: 'saved', watched: snapshot });
    } catch (error) {
      if (error instanceof TemplateNotLinkedError) setSaved({ id: error.id, linked: false });
      setStatus({ kind: 'failed', message: saveFailureText(t, error, kind) });
    }
  }

  return {
    name,
    rename: (next) => {
      setName(next);
      setStatus({ kind: 'idle' });
    },
    status: status.kind === 'saved' && !same(status.watched, watched) ? { kind: 'idle' } : status,
    save,
    fail: (message) => {
      setStatus({ kind: 'failed', message });
    },
  };
}

/** The editor's bar; `children` are the editor's own fields (a collar template's colour). */
export function TemplateSaveBar({
  backLabel,
  onBack,
  saving,
  onSave,
  children,
}: {
  backLabel: string;
  onBack: () => void;
  saving: TemplateSaving;
  onSave: () => void;
  children?: ReactNode;
}) {
  const t = useT();
  const nameId = useId();
  const { status } = saving;
  return (
    <div className="admin-editor-bar">
      <button type="button" className="admin-back" onClick={onBack}>
        ← {backLabel}
      </button>
      <div className="editor-field admin-name">
        <label htmlFor={nameId}>{t('admin:templateName')}</label>
        <input
          id={nameId}
          type="text"
          value={saving.name}
          maxLength={80}
          onChange={(event) => {
            saving.rename(event.target.value);
          }}
        />
      </div>
      {children}
      <button
        type="button"
        className="export-primary"
        aria-disabled={status.kind === 'saving'}
        onClick={onSave}
      >
        {t('admin:save')}
      </button>
      {status.kind !== 'idle' && (
        <p
          role={status.kind === 'failed' ? 'alert' : 'status'}
          className={status.kind === 'failed' ? 'admin-error' : 'admin-saved'}
        >
          {status.kind === 'saving'
            ? t('admin:saving')
            : status.kind === 'saved'
              ? t('admin:saved')
              : status.message}
        </p>
      )}
    </div>
  );
}

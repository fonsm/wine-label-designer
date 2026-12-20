// A bottle's collar templates in the admin ("Bottles"): each with a drawn preview, edit, remove
// from the bottle (after a confirmation; the template itself stays), a new one, and adding one
// the shop already has.
import { useEffect, useId, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { AddCollarTemplate } from './AddCollarTemplate';
import { loadTemplates, setBottleTemplates, type AdminBottle, type AdminTemplate } from './api';
import { errorText } from './errorText';
import { CrossIcon, EditIcon, PlusIcon, WithIcon } from './icons';
import { CollarPreview } from './previews';

interface CollarTemplatesProps {
  bottle: AdminBottle;
  /** A collar template to edit, or null for a new one. */
  onEdit: (template: AdminTemplate | null) => void;
  /** The bottle's list of collar templates changed in the shop. */
  onTemplateIds: (ids: string[]) => void;
}

export function CollarTemplates({ bottle, onEdit, onTemplateIds }: CollarTemplatesProps) {
  const t = useT();
  const listId = useId();
  const ids = bottle.collarTemplateIds;
  const [templates, setTemplates] = useState<AdminTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let active = true;
    loadTemplates(ids)
      .then((loaded) => {
        if (active) setTemplates(loaded);
      })
      .catch((reason: unknown) => {
        if (active) setError(errorText(reason));
      });
    return () => {
      active = false;
    };
  }, [ids]);

  async function unlink(id: string) {
    const remaining = ids.filter((each) => each !== id);
    try {
      await setBottleTemplates(bottle.id, remaining, undefined, 'collar');
      setConfirming(null);
      setTemplates((current) => current?.filter((each) => each.id !== id) ?? null);
      onTemplateIds(remaining);
    } catch (reason) {
      setError(errorText(reason));
    }
  }

  /** Links an existing template after the bottle's others. */
  async function addExisting(template: AdminTemplate) {
    const next = [...ids, template.id];
    await setBottleTemplates(bottle.id, next, undefined, 'collar');
    setTemplates((current) => [...(current ?? []), template]);
    onTemplateIds(next);
    setAdding(false);
  }

  return (
    <>
      {error && (
        <p role="alert" className="admin-error">
          {t('admin:saveFailed', { details: error })}
        </p>
      )}
      <h4 id={listId}>{t('admin:collarTemplates')}</h4>
      {templates === null && !error && <p role="status">{t('admin:loadingTemplates')}</p>}
      {templates?.length === 0 && <p>{t('admin:noCollarTemplates')}</p>}
      {templates && templates.length > 0 && (
        <ul className="admin-templates" aria-labelledby={listId}>
          {templates.map((template) => (
            <li key={template.id}>
              <CollarPreview template={template} bottle={bottle} />
              {/* The name is the shop's own text. */}
              <strong>{template.name}</strong>
              <span className="admin-actions">
                <button
                  type="button"
                  aria-label={`${t('admin:edit')}: ${template.name}`}
                  onClick={() => {
                    onEdit(template);
                  }}
                >
                  <WithIcon icon={<EditIcon />}>{t('admin:edit')}</WithIcon>
                </button>
                {confirming === template.id ? (
                  <>
                    <button type="button" onClick={() => void unlink(template.id)}>
                      {t('admin:confirmUnlink')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirming(null);
                      }}
                    >
                      {t('admin:cancel')}
                    </button>
                    <span className="editor-hint">{t('admin:unlinkHint')}</span>
                  </>
                ) : (
                  <button
                    type="button"
                    aria-label={`${t('admin:unlink')}: ${template.name}`}
                    onClick={() => {
                      setConfirming(template.id);
                    }}
                  >
                    <WithIcon icon={<CrossIcon />}>{t('admin:unlink')}</WithIcon>
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="admin-actions">
        <button
          type="button"
          onClick={() => {
            onEdit(null);
          }}
        >
          <WithIcon icon={<PlusIcon />}>{t('admin:newCollarTemplate')}</WithIcon>
        </button>
        <button
          type="button"
          aria-expanded={adding}
          onClick={() => {
            setAdding(!adding);
          }}
        >
          <WithIcon icon={<PlusIcon />}>{t('admin:addExistingCollar')}</WithIcon>
        </button>
      </div>
      {adding && (
        <AddCollarTemplate
          bottle={bottle}
          ids={ids}
          onAdd={addExisting}
          onClose={() => {
            setAdding(false);
          }}
        />
      )}
    </>
  );
}

// A bottle's full-cover templates in the admin ("Bottles"; docs/specs/full-cover-label.md, "In the
// admin page"): each with a drawn preview of its design area, edit, remove from the bottle (after
// a confirmation; the template itself stays), and a new one. A bottle whose full cover does not
// fit says why and offers none.
import { useEffect, useId, useMemo, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { loadTemplates, setBottleTemplates, type AdminBottle, type AdminTemplate } from './api';
import { errorText } from './errorText';
import { adminFullCover } from './fullCover';
import { CrossIcon, EditIcon, PlusIcon, WithIcon } from './icons';
import { PreviewInView, storedDesign } from './previews';

interface FullCoverTemplatesProps {
  bottle: AdminBottle;
  /** A full-cover template to edit, or null for a new one. */
  onEdit: (template: AdminTemplate | null) => void;
  /** The bottle's list of full-cover templates changed in the shop. */
  onTemplateIds: (ids: string[]) => void;
}

const PREVIEW_PX = 240;

export function FullCoverTemplates({ bottle, onEdit, onTemplateIds }: FullCoverTemplatesProps) {
  const t = useT();
  const listId = useId();
  const ids = useMemo(() => bottle.fullCover?.templateIds ?? [], [bottle.fullCover]);
  const cover = useMemo(() => adminFullCover(bottle), [bottle]);
  const [templates, setTemplates] = useState<AdminTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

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
      await setBottleTemplates(bottle.id, remaining, undefined, 'fullCover');
      setConfirming(null);
      setTemplates((current) => current?.filter((each) => each.id !== id) ?? null);
      onTemplateIds(remaining);
    } catch (reason) {
      setError(errorText(reason));
    }
  }

  if (!cover) return null;
  return (
    <>
      <h4 id={listId}>{t('admin:fullCoverTemplates')}</h4>
      {'problem' in cover && (
        <p className="admin-warning">{t('admin:fullCoverProblem', { problem: cover.problem })}</p>
      )}
      {error && (
        <p role="alert" className="admin-error">
          {t('admin:saveFailed', { details: error })}
        </p>
      )}
      {templates === null && !error && <p role="status">{t('admin:loadingTemplates')}</p>}
      {templates?.length === 0 && <p>{t('admin:noFullCoverTemplates')}</p>}
      {templates && templates.length > 0 && (
        <ul className="admin-templates" aria-labelledby={listId}>
          {templates.map((template) => (
            <FullCoverItem
              key={template.id}
              template={template}
              confirming={confirming === template.id}
              onEdit={
                'offer' in cover
                  ? () => {
                      onEdit(template);
                    }
                  : null
              }
              onAsk={() => {
                setConfirming(template.id);
              }}
              onCancel={() => {
                setConfirming(null);
              }}
              onUnlink={() => void unlink(template.id)}
            />
          ))}
        </ul>
      )}
      {'offer' in cover && (
        <div className="admin-actions">
          <button
            type="button"
            onClick={() => {
              onEdit(null);
            }}
          >
            <WithIcon icon={<PlusIcon />}>{t('admin:newFullCoverTemplate')}</WithIcon>
          </button>
        </div>
      )}
    </>
  );
}

function FullCoverItem({
  template,
  confirming,
  onEdit,
  onAsk,
  onCancel,
  onUnlink,
}: {
  template: AdminTemplate;
  confirming: boolean;
  /** Null when the bottle's full cover does not fit: nothing can be edited on it. */
  onEdit: (() => void) | null;
  onAsk: () => void;
  onCancel: () => void;
  onUnlink: () => void;
}) {
  const t = useT();
  const design = useMemo(() => storedDesign(template), [template]);
  const { name } = template;
  return (
    <li>
      {design?.labelKind === 'fullCover' ? (
        <PreviewInView design={design} px={PREVIEW_PX} />
      ) : (
        <p className="admin-error">{t('admin:brokenFullCover')}</p>
      )}
      {/* The name is the shop's own text. */}
      <strong>{name}</strong>
      <span className="admin-actions">
        {onEdit && (
          <button type="button" aria-label={`${t('admin:edit')}: ${name}`} onClick={onEdit}>
            <WithIcon icon={<EditIcon />}>{t('admin:edit')}</WithIcon>
          </button>
        )}
        {confirming ? (
          <>
            <button type="button" autoFocus onClick={onUnlink}>
              {t('admin:confirmUnlink')}
            </button>
            <button type="button" onClick={onCancel}>
              {t('admin:cancel')}
            </button>
            <span className="editor-hint">{t('admin:unlinkHint')}</span>
          </>
        ) : (
          <button type="button" aria-label={`${t('admin:unlink')}: ${name}`} onClick={onAsk}>
            <WithIcon icon={<CrossIcon />}>{t('admin:unlink')}</WithIcon>
          </button>
        )}
      </span>
    </li>
  );
}

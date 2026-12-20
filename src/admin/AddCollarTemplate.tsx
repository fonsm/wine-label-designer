// "Add existing collar template": the shop's collar templates this bottle does not have yet,
// those for the bottle's size first, searchable by name. Adding links one after the
// bottle's others, so the shop owner never has to edit the Bottle entry itself.
import { useEffect, useId, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { parseCollarTemplateFile } from '../collar/templateFile';
import { listAllTemplates, type AdminBottle, type AdminTemplate } from './api';
import { collarBottle } from './collar';
import { collarSheet } from '../collar/sheet';
import { CollarPreview } from './previews';
import { CrossIcon, PlusIcon, WithIcon } from './icons';
import { errorText } from './errorText';

interface AddCollarTemplateProps {
  bottle: AdminBottle;
  /** The bottle's collar templates (not offered again). */
  ids: readonly string[];
  onAdd: (template: AdminTemplate) => Promise<void>;
  onClose: () => void;
}

type Size = { widthMm: number; heightMm: number };

const tenth = (mm: number) => String(Math.round(mm * 10) / 10);
const sizeText = (size: Size) => `${tenth(size.widthMm)} × ${tenth(size.heightMm)} mm`;

/** The size of the collar sheet a template was made for. */
function templateSize(template: AdminTemplate, bottle: AdminBottle): Size | null {
  const shape = collarBottle(bottle);
  return shape && parseCollarTemplateFile(template.design, shape);
}

/** The bottle's collar sheet. */
function bottleSize(bottle: AdminBottle): Size | null {
  const shape = collarBottle(bottle);
  const sheet = shape && collarSheet(shape);
  return sheet && { widthMm: sheet.widthMm, heightMm: sheet.heightMm };
}

export function AddCollarTemplate({ bottle, ids, onAdd, onClose }: AddCollarTemplateProps) {
  const t = useT();
  const listId = useId();
  const searchId = useId();
  const [all, setAll] = useState<AdminTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listAllTemplates(undefined, 'collar')
      .then((templates) => {
        if (active) setAll(templates);
      })
      .catch((reason: unknown) => {
        if (active) setError(errorText(reason));
      });
    return () => {
      active = false;
    };
  }, []);

  /** The size a template was made for, if it differs from the bottle's. */
  const wanted = bottleSize(bottle);
  function otherSize(template: AdminTemplate): string | null {
    const size = templateSize(template, bottle);
    if (!size || !wanted) return null;
    const same =
      Math.abs(size.widthMm - wanted.widthMm) < 0.05 &&
      Math.abs(size.heightMm - wanted.heightMm) < 0.05;
    return same ? null : sizeText(size);
  }

  const query = search.trim().toLowerCase();
  const choices = (all ?? [])
    .filter((template) => !ids.includes(template.id))
    .filter((template) => template.name.toLowerCase().includes(query))
    // Those for this bottle's size first.
    .sort((a, b) => Number(otherSize(a) !== null) - Number(otherSize(b) !== null));

  async function add(template: AdminTemplate) {
    if (adding) return;
    setAdding(template.id);
    try {
      await onAdd(template);
    } catch (reason) {
      setError(errorText(reason));
    } finally {
      setAdding(null);
    }
  }

  return (
    <section className="admin-add" aria-labelledby={listId}>
      <div className="admin-add-head">
        <h5 id={listId}>{t('admin:otherCollarTemplates')}</h5>
        <button type="button" onClick={onClose}>
          <WithIcon icon={<CrossIcon />}>{t('admin:close')}</WithIcon>
        </button>
      </div>
      {error && (
        <p role="alert" className="admin-error">
          {t('admin:saveFailed', { details: error })}
        </p>
      )}
      {all === null && !error && <p role="status">{t('admin:loadingOther')}</p>}
      {all !== null && (
        <div className="editor-field">
          <label htmlFor={searchId}>{t('admin:search')}</label>
          <input
            id={searchId}
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
        </div>
      )}
      {all !== null && choices.length === 0 && !query && <p>{t('admin:noOtherCollarTemplates')}</p>}
      {choices.length > 0 && (
        <ul className="admin-templates" aria-labelledby={listId}>
          {choices.map((template) => {
            const size = otherSize(template);
            return (
              <li key={template.id}>
                <CollarPreview template={template} bottle={bottle} />
                {/* The name is the shop's own text. */}
                <strong>{template.name}</strong>
                <span className="admin-actions">
                  <button
                    type="button"
                    aria-label={`${t('admin:add')}: ${template.name}`}
                    aria-disabled={adding !== null}
                    onClick={() => void add(template)}
                  >
                    <WithIcon icon={<PlusIcon />}>{t('admin:add')}</WithIcon>
                  </button>
                  {size && <span className="editor-hint">{t('admin:otherSize', { size })}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// "Add existing template": the shop's templates of a kind (label or collar) this bottle does not
// have yet, those for the bottle's size first, searchable by name. Adding links one after the
// bottle's others, so the shop owner never has to edit the Bottle entry itself.
import { useEffect, useId, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { parseCollarTemplateFile } from '../collar/templateFile';
import { listAllTemplates, type AdminBottle, type AdminTemplate, type TemplateKind } from './api';
import { collarBottle } from './collar';
import { collarSheet } from '../collar/sheet';
import { TemplatePreview, storedDesign } from './TemplateList';
import { errorText } from './errorText';

interface AddTemplateProps {
  bottle: AdminBottle;
  kind: TemplateKind;
  /** The bottle's templates of this kind (not offered again). */
  ids: readonly string[];
  onAdd: (template: AdminTemplate) => Promise<void>;
  onClose: () => void;
}

type Size = { widthMm: number; heightMm: number };

const tenth = (mm: number) => String(Math.round(mm * 10) / 10);
const sizeText = (size: Size) => `${tenth(size.widthMm)} × ${tenth(size.heightMm)} mm`;

/** The size a template was made for: a label's, or a collar template's sheet. */
function templateSize(
  kind: TemplateKind,
  template: AdminTemplate,
  bottle: AdminBottle,
): Size | null {
  if (kind === 'label') return storedDesign(template)?.labelSize ?? null;
  const shape = collarBottle(bottle);
  return shape && parseCollarTemplateFile(template.design, shape);
}

/** The bottle's size for templates of a kind. */
function bottleSize(kind: TemplateKind, bottle: AdminBottle): Size | null {
  if (kind === 'label') return bottle.labelSize;
  const shape = collarBottle(bottle);
  const sheet = shape && collarSheet(shape);
  return sheet && { widthMm: sheet.widthMm, heightMm: sheet.heightMm };
}

const TEXTS = {
  label: { title: 'admin:otherTemplates', none: 'admin:noOtherTemplates' },
  collar: { title: 'admin:otherCollarTemplates', none: 'admin:noOtherCollarTemplates' },
} as const;

export function AddTemplate({ bottle, kind, ids, onAdd, onClose }: AddTemplateProps) {
  const t = useT();
  const listId = useId();
  const searchId = useId();
  const [all, setAll] = useState<AdminTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    listAllTemplates(undefined, kind)
      .then((templates) => {
        if (active) setAll(templates);
      })
      .catch((reason: unknown) => {
        if (active) setError(errorText(reason));
      });
    return () => {
      active = false;
    };
  }, [kind]);

  /** The size a template was made for, if it differs from the bottle's. */
  const wanted = bottleSize(kind, bottle);
  function otherSize(template: AdminTemplate): string | null {
    const size = templateSize(kind, template, bottle);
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
        <h3 id={listId}>{t(TEXTS[kind].title)}</h3>
        <button type="button" onClick={onClose}>
          {t('admin:close')}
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
      {all !== null && choices.length === 0 && !query && <p>{t(TEXTS[kind].none)}</p>}
      {choices.length > 0 && (
        <ul className="admin-templates" aria-labelledby={listId}>
          {choices.map((template) => {
            const size = otherSize(template);
            return (
              <li key={template.id}>
                <TemplatePreview template={template} kind={kind} bottle={bottle} />
                {/* The name is the shop's own text. */}
                <strong>{template.name}</strong>
                <span className="admin-actions">
                  <button
                    type="button"
                    aria-label={`${t('admin:add')}: ${template.name}`}
                    aria-disabled={adding !== null}
                    onClick={() => void add(template)}
                  >
                    {t('admin:add')}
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

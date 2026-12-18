// "Add from library": the app's own templates, several at once, for one bottle. Each is drawn as
// it will be on this bottle, so a label of another size shows what it does to the design.
import { useId, useMemo, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { saveFailureText, type AdminBottle, type AdminTemplate } from './api';
import { sizeText } from './ideaReview';
import {
  addFromLibrary,
  libraryDesign,
  libraryTemplates,
  onBottle,
  type LibraryResult,
} from './library';
import { sameLabelSize } from './templateIdeas';
import { DrawnPreview } from './TemplateList';
import { templateMessages } from '../templates/messages';

interface AddFromLibraryProps {
  bottle: AdminBottle;
  /** The bottle's templates, loaded: the library shows only the others. */
  templates: readonly AdminTemplate[];
  /** Templates were added to the bottle in the shop. */
  onAdded: (result: LibraryResult) => void;
  onClose: () => void;
}

export function AddFromLibrary({ bottle, templates, onAdded, onClose }: AddFromLibraryProps) {
  const t = useT();
  const titleId = useId();
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choices = useMemo(
    () =>
      libraryTemplates()
        .map((template) => {
          const design = libraryDesign(template, bottle);
          return {
            id: template.id,
            design,
            madeFor: sameLabelSize(template.design.labelSize, design.labelSize)
              ? null
              : sizeText(template.design.labelSize),
          };
        })
        .filter(({ id, design }) => {
          const names = Object.values(templateMessages).map(
            (texts) => texts.templateNames[id] ?? id,
          );
          return !onBottle(templates, design, names);
        }),
    [bottle, templates],
  );
  const nameOf = (id: string) => t(`templates:templateNames.${id}`);

  function toggle(id: string) {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
    setError(null);
  }

  async function add() {
    if (busy) return;
    const items = choices
      .filter((choice) => chosen.has(choice.id))
      .map(({ id, design }) => ({ name: nameOf(id), design }));
    if (items.length === 0) {
      setError(t('admin:libraryNothing'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await addFromLibrary(bottle, items);
      if (result.failed !== null) setError(saveFailureText(t, result.failed, 'label'));
      onAdded(result);
    } catch (reason) {
      setError(saveFailureText(t, reason, 'label'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-add" aria-labelledby={titleId}>
      <div className="admin-add-head">
        <h3 id={titleId}>{t('admin:libraryTitle')}</h3>
        <button type="button" onClick={onClose}>
          {t('admin:close')}
        </button>
      </div>
      {choices.length === 0 ? (
        <p>{t('admin:libraryNone')}</p>
      ) : (
        <>
          <p className="editor-hint">{t('admin:libraryHint')}</p>
          <ul className="admin-library" aria-labelledby={titleId}>
            {choices.map(({ id, design, madeFor }) => (
              <li key={id}>
                <label>
                  <DrawnPreview design={design} />
                  <span className="admin-check">
                    <input
                      type="checkbox"
                      aria-label={nameOf(id)}
                      checked={chosen.has(id)}
                      onChange={() => {
                        toggle(id);
                      }}
                    />
                    <strong>{nameOf(id)}</strong>
                  </span>
                </label>
                {madeFor && (
                  <span className="editor-hint">
                    {t('admin:libraryOtherSize', { size: madeFor })}
                  </span>
                )}
              </li>
            ))}
          </ul>
          {error && (
            <p role="alert" className="admin-error">
              {error}
            </p>
          )}
          <div className="admin-actions">
            <button
              type="button"
              className="export-primary"
              aria-disabled={busy}
              onClick={() => void add()}
            >
              {busy ? t('admin:libraryAdding') : t('admin:libraryAdd')}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

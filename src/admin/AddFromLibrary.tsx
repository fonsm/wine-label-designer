// "Add from library": the app's own templates, several at once, for one bottle: those made
// for its label size that it does not have yet.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { saveFailureText, type AdminBottle, type AdminTemplate } from './api';
import { sizeText } from './ideaReview';
import {
  addFromLibrary,
  byOccasion,
  libraryDesign,
  libraryNameKey,
  libraryNames,
  labelSizeOf,
  libraryTemplatesFor,
  onBottle,
  type LibraryResult,
} from './library';
import { DrawnPreview } from './TemplateList';
import type { Design } from '../model/schema';

interface AddFromLibraryProps {
  bottle: AdminBottle;
  /** The bottle's templates, loaded: the library shows only the others. */
  templates: readonly AdminTemplate[];
  /** Templates were added to the bottle in the shop. */
  onAdded: (result: LibraryResult) => void;
  onClose: () => void;
}

export default function AddFromLibrary({
  bottle,
  templates,
  onAdded,
  onClose,
}: AddFromLibraryProps) {
  const t = useT();
  const titleId = useId();
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const choices = useMemo(
    () =>
      libraryTemplatesFor(bottle)
        .map((template) => {
          const design = libraryDesign(template, bottle);
          return {
            id: template.id,
            design,
          };
        })
        .filter(({ id, design }) => !onBottle(templates, design, libraryNames(id))),
    [bottle, templates],
  );
  const nameOf = (id: string) => t(libraryNameKey(id));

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
        <p>
          {libraryTemplatesFor(bottle).length === 0
            ? t('admin:libraryNoSize', { size: sizeText(labelSizeOf(bottle)) })
            : t('admin:libraryNone')}
        </p>
      ) : (
        <>
          <p className="editor-hint">{t('admin:libraryHint')}</p>
          {byOccasion(choices).map((group) => (
            <section key={group.occasion} aria-labelledby={`${titleId}-${group.occasion}`}>
              <h4 id={`${titleId}-${group.occasion}`}>
                {t(`library:occasions.${group.occasion}`)}
              </h4>
              <ul className="admin-library" aria-labelledby={`${titleId}-${group.occasion}`}>
                {group.templates.map(({ id, design }) => (
                  <li key={id}>
                    <label>
                      <PreviewInView design={design} />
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
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {error && (
            <p role="alert" className="admin-error">
              {error}
            </p>
          )}
          <div className="admin-actions admin-library-actions">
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

/** A preview drawn only once it is (nearly) in view: the library has about a hundred. */
function PreviewInView({ design }: { design: Design }) {
  const place = useRef<HTMLSpanElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (seen || !place.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
      },
      { rootMargin: '300px' },
    );
    observer.observe(place.current);
    return () => {
      observer.disconnect();
    };
  }, [seen]);
  if (seen) return <DrawnPreview design={design} />;
  const { widthMm, heightMm } = design.labelSize;
  return (
    <span
      ref={place}
      className="admin-preview"
      style={{ aspectRatio: `${String(widthMm)} / ${String(heightMm)}` }}
    />
  );
}

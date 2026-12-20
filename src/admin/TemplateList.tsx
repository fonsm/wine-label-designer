// One bottle's templates in the admin: its label templates and, if the shop offers the collar
// label on it, its collar templates. Each with a drawn preview, edit, remove from the bottle
// (after a confirmation; the template itself stays), a new template, and adding an existing one.
import { lazy, Suspense, useEffect, useId, useMemo, useState } from 'react';
import { collarSheet } from '../collar/sheet';
import { parseCollarTemplateFile } from '../collar/templateFile';
import { useCollarThumbnail } from '../collar/thumbnail';
import { useT } from '../i18n/I18nContext';
import type { Design } from '../model/schema';
import { parseDesignJson } from '../model/serialize';
import { useLiveThumbnail } from '../templates/liveThumbnail';
import { AddTemplate } from './AddTemplate';
import { BottleIdeas } from './BottleIdeas';
import {
  loadTemplates,
  setBottleTemplates,
  type AdminBottle,
  type AdminTemplate,
  type TemplateKind,
} from './api';
import { collarBottle } from './collar';
import { PrintFromDesign } from './PrintFromDesign';
import { errorText } from './errorText';

// With about a hundred templates: loaded only when it is opened.
const AddFromLibrary = lazy(() => import('./AddFromLibrary'));

interface TemplateListProps {
  bottle: AdminBottle;
  onBack: () => void;
  /** A template of a kind to edit, or null for a new one. */
  onEdit: (kind: TemplateKind, template: AdminTemplate | null) => void;
  /** The bottle's list of templates of a kind changed in the shop. */
  onTemplateIds: (kind: TemplateKind, ids: string[]) => void;
  /** "Request label ideas" for this bottle (docs/specs/admin.md, "Template ideas"). */
  onRequestIdeas: () => void;
  /** The template ideas for this bottle. */
  onShowIdeas: () => void;
}

/** The stored design, checked; null if it is broken. */
export function storedDesign(template: AdminTemplate): Design | null {
  const loaded = parseDesignJson(JSON.stringify(template.design));
  return loaded.ok ? loaded.design : null;
}

/**
 * A template's drawn preview: a label, or a collar template as printed on the bottle's collar
 * sheet (src/collar/thumbnail.ts).
 */
export function TemplatePreview({
  template,
  kind = 'label',
  bottle,
}: {
  template: AdminTemplate;
  kind?: TemplateKind;
  /** The bottle (for a collar template: its sheet). */
  bottle: AdminBottle;
}) {
  const design = useMemo(
    () => (kind === 'label' ? storedDesign(template) : null),
    [template, kind],
  );
  if (kind === 'collar') return <CollarPreview template={template} bottle={bottle} />;
  return design ? <DrawnPreview design={design} /> : <span className="admin-preview" />;
}

function CollarPreview({ template, bottle }: { template: AdminTemplate; bottle: AdminBottle }) {
  const shape = useMemo(() => collarBottle(bottle), [bottle]);
  const sheet = useMemo(() => (shape ? collarSheet(shape) : null), [shape]);
  const content = useMemo(
    () => (shape ? parseCollarTemplateFile(template.design, shape) : null),
    [template, shape],
  );
  const stored = useMemo(() => (content ? { ...content, id: 'preview' } : null), [content]);
  const src = useCollarThumbnail(stored, content?.background ?? '#ffffff', sheet);
  return (
    <span
      className="admin-preview"
      style={
        sheet ? { aspectRatio: `${String(sheet.widthMm)} / ${String(sheet.heightMm)}` } : undefined
      }
    >
      {src && <img src={src} alt="" />}
    </span>
  );
}

export function DrawnPreview({ design }: { design: Design }) {
  const src = useLiveThumbnail(design, true);
  const { widthMm, heightMm } = design.labelSize;
  return (
    <span
      className="admin-preview"
      style={{ aspectRatio: `${String(widthMm)} / ${String(heightMm)}` }}
    >
      {src && <img src={src} alt="" />}
    </span>
  );
}

export function TemplateList({
  bottle,
  onBack,
  onEdit,
  onTemplateIds,
  onRequestIdeas,
  onShowIdeas,
}: TemplateListProps) {
  const t = useT();
  return (
    <section className="admin-panel">
      <button type="button" className="admin-back" onClick={onBack}>
        ← {t('admin:back')}
      </button>
      <h2>{bottle.name}</h2>
      {!bottle.labelSize && <p className="editor-hint">{t('admin:sizeDefault')}</p>}
      <TemplateSection
        bottle={bottle}
        kind="label"
        ids={bottle.templateIds}
        onEdit={onEdit}
        onTemplateIds={onTemplateIds}
      />
      <BottleIdeas bottle={bottle} onRequest={onRequestIdeas} onShow={onShowIdeas} />
      {collarBottle(bottle) ? (
        <TemplateSection
          bottle={bottle}
          kind="collar"
          ids={bottle.collarTemplateIds}
          onEdit={onEdit}
          onTemplateIds={onTemplateIds}
        />
      ) : (
        <>
          <h3>{t('admin:collarTemplates')}</h3>
          <p className="editor-hint">{t('admin:collarNotOffered')}</p>
        </>
      )}
      <PrintFromDesign bottle={bottle} />
    </section>
  );
}

/** The texts that differ between label templates and collar templates. */
const TEXTS = {
  label: {
    title: 'admin:templates',
    none: 'admin:noTemplates',
    create: 'admin:newTemplate',
    addExisting: 'admin:addExisting',
  },
  collar: {
    title: 'admin:collarTemplates',
    none: 'admin:noCollarTemplates',
    create: 'admin:newCollarTemplate',
    addExisting: 'admin:addExistingCollar',
  },
} as const;

function TemplateSection({
  bottle,
  kind,
  ids,
  onEdit,
  onTemplateIds,
}: Pick<TemplateListProps, 'bottle' | 'onEdit' | 'onTemplateIds'> & {
  kind: TemplateKind;
  ids: string[];
}) {
  const t = useT();
  const texts = TEXTS[kind];
  const listId = useId();
  const [templates, setTemplates] = useState<AdminTemplate[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [adding, setAdding] = useState<'existing' | 'library' | null>(null);
  /** How many the library just added (a message), or null. */
  const [added, setAdded] = useState<number | null>(null);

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
      await setBottleTemplates(bottle.id, remaining, undefined, kind);
      setConfirming(null);
      setTemplates((current) => current?.filter((each) => each.id !== id) ?? null);
      onTemplateIds(kind, remaining);
    } catch (reason) {
      setError(errorText(reason));
    }
  }

  /** Links an existing template after the bottle's others. */
  async function addExisting(template: AdminTemplate) {
    const next = [...ids, template.id];
    await setBottleTemplates(bottle.id, next, undefined, kind);
    setTemplates((current) => [...(current ?? []), template]);
    onTemplateIds(kind, next);
    setAdding(null);
  }

  return (
    <>
      {error && (
        <p role="alert" className="admin-error">
          {t('admin:saveFailed', { details: error })}
        </p>
      )}
      <h3 id={listId}>{t(texts.title)}</h3>
      {templates === null && !error && <p role="status">{t('admin:loadingTemplates')}</p>}
      {templates?.length === 0 && <p>{t(texts.none)}</p>}
      {templates && templates.length > 0 && (
        <ul className="admin-templates" aria-labelledby={listId}>
          {templates.map((template) => (
            <li key={template.id}>
              <TemplatePreview template={template} kind={kind} bottle={bottle} />
              {/* The name is the shop's own text. */}
              <strong>{template.name}</strong>
              <span className="admin-actions">
                <button
                  type="button"
                  aria-label={`${t('admin:edit')}: ${template.name}`}
                  onClick={() => {
                    onEdit(kind, template);
                  }}
                >
                  {t('admin:edit')}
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
                    {t('admin:unlink')}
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
          className="export-primary"
          onClick={() => {
            onEdit(kind, null);
          }}
        >
          {t(texts.create)}
        </button>
        <button
          type="button"
          aria-expanded={adding === 'existing'}
          onClick={() => {
            setAdded(null);
            setAdding(adding === 'existing' ? null : 'existing');
          }}
        >
          {t(texts.addExisting)}
        </button>
        {kind === 'label' && (
          <button
            type="button"
            aria-expanded={adding === 'library'}
            onClick={() => {
              setAdded(null);
              setAdding(adding === 'library' ? null : 'library');
            }}
          >
            {t('admin:addLibrary')}
          </button>
        )}
      </div>
      {added !== null && <p role="status">{t('admin:libraryAdded', { number: added })}</p>}
      {adding === 'library' && templates && (
        <Suspense fallback={<p role="status">{t('admin:loadingTemplates')}</p>}>
          <AddFromLibrary
            bottle={bottle}
            templates={templates}
            onAdded={(result) => {
              if (result.added.length > 0) {
                setTemplates((current) => [...(current ?? []), ...result.added]);
                onTemplateIds(kind, result.ids);
                setAdded(result.added.length);
              }
              // Stays open with its message if it stopped before the last one.
              if (result.failed === null) setAdding(null);
            }}
            onClose={() => {
              setAdding(null);
            }}
          />
        </Suspense>
      )}
      {adding === 'existing' && (
        <AddTemplate
          bottle={bottle}
          kind={kind}
          ids={ids}
          onAdd={addExisting}
          onClose={() => {
            setAdding(null);
          }}
        />
      )}
    </>
  );
}

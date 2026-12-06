// Editing one collar template in the admin (the owner's plan, 2026-12-05): the designer on the
// bottle's front area (fixed by the bottle and its collar height; no bleed, a 1.5 mm safety
// margin), without photos, texts at most 120 characters; the background colour; the bottle with
// the collar in 3D. "Save in the shop" writes the shop's "Collar template" entry (a new one is
// created and linked to the bottle).
import { useId, useMemo, useState } from 'react';
import { COLLAR_SAFE_MARGIN_MM } from '../collar/template';
import {
  collarTemplateFile,
  parseCollarTemplateFile,
  type CollarTemplateContent,
} from '../collar/templateFile';
import { Editor } from '../editor/Editor';
import type { EditSurface } from '../editor/surface';
import { useEditorState } from '../editor/useEditorState';
import { useT } from '../i18n/I18nContext';
import {
  MAX_COLLAR_TEXT_LENGTH,
  collarDesignSchema,
  createEmptyDesign,
  type Design,
} from '../model/schema';
import { LazyBottlePreview } from '../preview/LazyBottlePreview';
import type { BottleShape } from '../templates/bottles';
import {
  MAX_TEMPLATE_BYTES,
  TEMPLATE_KINDS,
  TemplateNotLinkedError,
  TemplateTooLargeError,
  createTemplate,
  saveTemplate,
  setBottleTemplates,
  type AdminBottle,
  type AdminTemplate,
} from './api';
import { collarArea, collarBottle, collarDesign, collarElements } from './collar';
import { errorText } from './errorText';

interface CollarTemplateEditorProps {
  bottle: AdminBottle;
  /** The collar template to edit, or null for a new one. */
  template: AdminTemplate | null;
  onBack: () => void;
  /** A new collar template was created and linked: the bottle's new list. */
  onTemplateIds: (ids: string[]) => void;
}

type Status =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'saved'; design: Design; background: string }
  | { kind: 'failed'; message: string };

const DEFAULT_BACKGROUND = '#ffffff';

export function CollarTemplateEditor(props: CollarTemplateEditorProps) {
  const t = useT();
  const shape = useMemo(() => collarBottle(props.bottle), [props.bottle]);
  const stored = props.template ? parseCollarTemplateFile(props.template.design) : null;
  if (!shape || (props.template && !stored)) {
    return (
      <section className="admin-panel">
        <button type="button" className="admin-back" onClick={props.onBack}>
          ← {props.bottle.name}
        </button>
        <p role="alert" className="admin-error">
          {t('admin:brokenCollar')}
        </p>
      </section>
    );
  }
  return <CollarDesigner {...props} shape={shape} stored={stored} />;
}

function CollarDesigner({
  bottle,
  template,
  onBack,
  onTemplateIds,
  shape,
  stored,
}: CollarTemplateEditorProps & { shape: BottleShape; stored: CollarTemplateContent | null }) {
  const t = useT();
  const nameId = useId();
  const backgroundId = useId();
  const area = useMemo(() => collarArea(shape), [shape]);
  const [state, dispatch] = useEditorState(
    collarDesign(stored, area, shape.id),
    collarDesignSchema,
  );
  const [name, setName] = useState(template?.name ?? t('admin:newCollarTemplate'));
  const [background, setBackground] = useState(stored?.background ?? DEFAULT_BACKGROUND);
  const [savedId, setSavedId] = useState<string | null>(template?.id ?? null);
  // False after the entry was created but the bottle refused it: saving again links it.
  const [linked, setLinked] = useState(true);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const design = state.history.present;

  const surface = useMemo<EditSurface>(
    () => ({ bleedMm: 0, safeMarginMm: COLLAR_SAFE_MARGIN_MM, paper: background }),
    [background],
  );

  // The 3D preview: the bottle with this collar template on its collar.
  const preview = useMemo<Design>(
    () => ({
      ...createEmptyDesign(),
      bottleId: shape.id,
      collar: {
        enabled: true,
        text: '',
        background,
        template: {
          id: 'preview',
          seal: stored?.seal ?? false,
          widthMm: area.widthMm,
          heightMm: area.heightMm,
          elements: collarElements(design.elements) ?? [],
        },
      },
    }),
    [shape, background, stored, area, design.elements],
  );

  // "Saved" only while the design and the colour are still the ones that were saved.
  const shown: Status =
    status.kind === 'saved' && (status.design !== design || status.background !== background)
      ? { kind: 'idle' }
      : status;

  async function save() {
    if (status.kind === 'saving') return;
    const elements = collarElements(design.elements);
    const file =
      elements &&
      collarTemplateFile({
        background,
        seal: stored?.seal ?? false,
        widthMm: area.widthMm,
        heightMm: area.heightMm,
        elements,
      });
    // Never store what the shop would refuse to show.
    if (!file || !parseCollarTemplateFile(JSON.parse(JSON.stringify(file)))) {
      setStatus({ kind: 'failed', message: t('admin:collarInvalid') });
      return;
    }
    setStatus({ kind: 'saving' });
    const label = name.trim() || t('admin:newCollarTemplate');
    try {
      if (savedId) {
        await saveTemplate(savedId, label, file);
        if (!linked) {
          const ids = [...bottle.collarTemplateIds, savedId];
          await setBottleTemplates(bottle.id, ids, undefined, 'collar').catch((error: unknown) => {
            throw new TemplateNotLinkedError(savedId, error);
          });
          setLinked(true);
          onTemplateIds(ids);
        }
      } else {
        const id = await createTemplate(
          { id: bottle.id, templateIds: bottle.collarTemplateIds },
          label,
          file,
          undefined,
          'collar',
        );
        setSavedId(id);
        setLinked(true);
        onTemplateIds([...bottle.collarTemplateIds, id]);
      }
      setStatus({ kind: 'saved', design, background });
    } catch (error) {
      if (error instanceof TemplateNotLinkedError) {
        setSavedId(error.id);
        setLinked(false);
      }
      setStatus({
        kind: 'failed',
        message:
          error instanceof TemplateNotLinkedError
            ? t('admin:notLinked', {
                details: error.message,
                field: TEMPLATE_KINDS['collar'].bottleField,
                definition: TEMPLATE_KINDS['collar'].definition,
              })
            : error instanceof TemplateTooLargeError
              ? t('admin:tooLarge', {
                  size: Math.ceil(error.bytes / 1000),
                  max: MAX_TEMPLATE_BYTES / 1000,
                })
              : t('admin:saveFailed', {
                  details: errorText(error),
                }),
      });
    }
  }

  return (
    <section className="admin-panel">
      <div className="admin-editor-bar">
        <button type="button" className="admin-back" onClick={onBack}>
          ← {bottle.name}
        </button>
        <div className="editor-field admin-name">
          <label htmlFor={nameId}>{t('admin:templateName')}</label>
          <input
            id={nameId}
            type="text"
            value={name}
            maxLength={80}
            onChange={(event) => {
              setName(event.target.value);
              setStatus({ kind: 'idle' });
            }}
          />
        </div>
        <div className="editor-field">
          <label htmlFor={backgroundId}>{t('admin:collarBackground')}</label>
          <input
            id={backgroundId}
            type="color"
            value={background}
            onChange={(event) => {
              setBackground(event.target.value);
            }}
          />
        </div>
        <button
          type="button"
          className="export-primary"
          aria-disabled={status.kind === 'saving'}
          onClick={() => void save()}
        >
          {t('admin:save')}
        </button>
        {shown.kind !== 'idle' && (
          <p
            role={shown.kind === 'failed' ? 'alert' : 'status'}
            className={shown.kind === 'failed' ? 'admin-error' : 'admin-saved'}
          >
            {shown.kind === 'saving'
              ? t('admin:saving')
              : shown.kind === 'saved'
                ? t('admin:saved')
                : shown.message}
          </p>
        )}
      </div>
      <p className="editor-hint">
        {t('admin:collarArea', {
          size: `${String(area.widthMm)} × ${String(area.heightMm)} mm`,
        })}
      </p>
      <Editor
        state={state}
        dispatch={dispatch}
        fixedBottle
        fixedLabelSize={design.labelSize}
        collarAllowed={false}
        printDownload={false}
        templates={false}
        designFiles={false}
        photos={false}
        maxTextLength={MAX_COLLAR_TEXT_LENGTH}
        surface={surface}
        preview={<LazyBottlePreview design={preview} bottle={shape} />}
      />
    </section>
  );
}

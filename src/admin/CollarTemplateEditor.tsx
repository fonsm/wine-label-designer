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
  type CollarSeal,
  type Design,
} from '../model/schema';
import { LazyBottlePreview } from '../preview/LazyBottlePreview';
import type { BottleShape } from '../templates/bottles';
import type { AdminBottle, AdminTemplate } from './api';
import { sealDiameterMm } from '../collar/seal';
import { collarArea, collarBottle, collarDesign, collarElements } from './collar';
import { TemplateSaveBar, useTemplateSaving } from './TemplateSaveBar';

interface CollarTemplateEditorProps {
  bottle: AdminBottle;
  /** The collar template to edit, or null for a new one. */
  template: AdminTemplate | null;
  onBack: () => void;
  /** A new collar template was created and linked: the bottle's new list. */
  onTemplateIds: (ids: string[]) => void;
}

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
  const backgroundId = useId();
  const area = useMemo(() => collarArea(shape), [shape]);
  const [state, dispatch] = useEditorState(
    collarDesign(stored, area, shape.id),
    collarDesignSchema,
  );
  const [background, setBackground] = useState(stored?.background ?? DEFAULT_BACKGROUND);
  const design = state.history.present;
  // The seal: its own round design, at its size on this bottle (src/collar/seal.ts).
  const sealSize = useMemo(() => {
    const diameter = sealDiameterMm(shape);
    return { widthMm: diameter, heightMm: diameter };
  }, [shape]);
  const [sealState, sealDispatch] = useEditorState(
    collarDesign(storedSeal(stored), sealSize, shape.id),
    collarDesignSchema,
  );
  const sealDesign = sealState.history.present;
  const [withSeal, setWithSeal] = useState(Boolean(stored?.seal));
  const [sealPhoto, setSealPhoto] = useState(stored?.seal?.photo ?? false);
  const [part, setPart] = useState<'band' | 'seal'>('band');
  const saving = useTemplateSaving({
    bottle,
    kind: 'collar',
    template,
    defaultName: t('admin:newCollarTemplate'),
    watched: [design, background, withSeal, sealDesign, sealPhoto],
    onTemplateIds,
  });

  const surface = useMemo<EditSurface>(
    () => ({ bleedMm: 0, safeMarginMm: COLLAR_SAFE_MARGIN_MM, paper: background }),
    [background],
  );
  const sealSurface = useMemo<EditSurface>(() => ({ ...surface, round: true }), [surface]);

  /** The seal as the template holds it, or null without one (or if it holds a photo element). */
  const seal = useMemo<CollarSeal | null>(() => {
    if (!withSeal) return null;
    const elements = collarElements(sealDesign.elements);
    return elements && { diameterMm: sealSize.widthMm, photo: sealPhoto, elements };
  }, [withSeal, sealDesign.elements, sealSize, sealPhoto]);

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
          seal,
          widthMm: area.widthMm,
          heightMm: area.heightMm,
          elements: collarElements(design.elements) ?? [],
        },
      },
    }),
    [shape, background, seal, area, design.elements],
  );

  function save() {
    const elements = collarElements(design.elements);
    const file =
      elements &&
      (!withSeal || seal) &&
      collarTemplateFile({
        background,
        seal,
        widthMm: area.widthMm,
        heightMm: area.heightMm,
        elements,
      });
    // Never store what the shop would refuse to show.
    if (!file || !parseCollarTemplateFile(JSON.parse(JSON.stringify(file)))) {
      saving.fail(t('admin:collarInvalid'));
      return;
    }
    void saving.save(file);
  }

  const editing = withSeal && part === 'seal' ? 'seal' : 'band';

  return (
    <section className="admin-panel">
      <TemplateSaveBar backLabel={bottle.name} onBack={onBack} saving={saving} onSave={save}>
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
      </TemplateSaveBar>
      <div className="admin-seal-options">
        <label className="collar-check">
          <input
            type="checkbox"
            checked={withSeal}
            onChange={(event) => {
              setWithSeal(event.target.checked);
            }}
          />
          <span>{t('admin:withSeal')}</span>
        </label>
        {withSeal && (
          <label className="collar-check">
            <input
              type="checkbox"
              checked={sealPhoto}
              onChange={(event) => {
                setSealPhoto(event.target.checked);
              }}
            />
            <span>{t('admin:sealPhoto')}</span>
          </label>
        )}
      </div>
      {withSeal && (
        <div className="admin-parts" role="group" aria-label={t('admin:editPart')}>
          {(['band', 'seal'] as const).map((each) => (
            <button
              key={each}
              type="button"
              aria-pressed={editing === each}
              onClick={() => {
                setPart(each);
              }}
            >
              {t(each === 'band' ? 'admin:editBand' : 'admin:editSeal')}
            </button>
          ))}
        </div>
      )}
      <p className="editor-hint">
        {editing === 'seal'
          ? t('admin:sealArea', { size: `${String(sealSize.widthMm)} mm` })
          : t('admin:collarArea', {
              size: `${String(area.widthMm)} × ${String(area.heightMm)} mm`,
            })}
      </p>
      <Editor
        key={editing}
        state={editing === 'seal' ? sealState : state}
        dispatch={editing === 'seal' ? sealDispatch : dispatch}
        fixedBottle
        fixedLabelSize={editing === 'seal' ? sealDesign.labelSize : design.labelSize}
        collarAllowed={false}
        printDownload={false}
        templates={false}
        designFiles={false}
        photos={false}
        maxTextLength={MAX_COLLAR_TEXT_LENGTH}
        surface={editing === 'seal' ? sealSurface : surface}
        preview={<LazyBottlePreview design={preview} bottle={shape} />}
      />
    </section>
  );
}

/** A stored seal as the designer's starting point (its square, its elements). */
function storedSeal(stored: CollarTemplateContent | null): CollarTemplateContent | null {
  const seal = stored?.seal;
  if (!seal) return null;
  return {
    background: stored.background,
    seal: null,
    widthMm: seal.diameterMm,
    heightMm: seal.diameterMm,
    elements: seal.elements,
  };
}

// Editing one collar template in the admin (the owner's decisions of 2026-12-07): the designer on
// the bottle's whole collar sheet, band and seal as one shape exactly as printed and in real size
// (src/collar/sheet.ts), its outside shaded, the cut not drawn, the safety margin faint; texts,
// shapes and graphics anywhere on it, also across band and seal; no photos, texts at most 120
// characters. "With a seal on the band" adds the seal to the shape, "Shoppers can fill the seal
// with their own photo" its photo spot. The 3D bottle shows the collar. "Save in the shop" writes
// the shop's "Collar template" entry (a new one is created and linked to the bottle).
import { useId, useMemo, useState } from 'react';
import { collarSheet, type CollarSheet } from '../collar/sheet';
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
import type { AdminBottle, AdminTemplate } from './api';
import { collarBottle, collarDesign, collarElements } from './collar';
import { TemplateSaveBar, useTemplateSaving } from './TemplateSaveBar';

interface CollarTemplateEditorProps {
  bottle: AdminBottle;
  /** The collar template to edit, or null for a new one. */
  template: AdminTemplate | null;
  /** The page "Back" goes to. */
  backLabel: string;
  onBack: () => void;
  /** A new collar template was created and linked: the bottle's new list. */
  onTemplateIds: (ids: string[]) => void;
}

const DEFAULT_BACKGROUND = '#ffffff';

export function CollarTemplateEditor(props: CollarTemplateEditorProps) {
  const t = useT();
  const shape = useMemo(() => collarBottle(props.bottle), [props.bottle]);
  const sheet = useMemo(() => (shape ? collarSheet(shape) : null), [shape]);
  const stored =
    props.template && shape ? parseCollarTemplateFile(props.template.design, shape) : null;
  if (!shape || !sheet || (props.template && !stored)) {
    return (
      <section className="admin-panel">
        <button type="button" className="admin-back" onClick={props.onBack}>
          ← {props.backLabel}
        </button>
        <p role="alert" className="admin-error">
          {t('admin:brokenCollar')}
        </p>
      </section>
    );
  }
  return <CollarDesigner {...props} shape={shape} sheet={sheet} stored={stored} />;
}

function CollarDesigner({
  bottle,
  template,
  backLabel,
  onBack,
  onTemplateIds,
  shape,
  sheet,
  stored,
}: CollarTemplateEditorProps & {
  shape: BottleShape;
  sheet: CollarSheet;
  stored: CollarTemplateContent | null;
}) {
  const t = useT();
  const backgroundId = useId();
  const [state, dispatch] = useEditorState(
    collarDesign(stored, sheet, shape.id),
    collarDesignSchema,
  );
  const [background, setBackground] = useState(stored?.background ?? DEFAULT_BACKGROUND);
  const [withSeal, setWithSeal] = useState(Boolean(stored?.seal));
  const [sealPhoto, setSealPhoto] = useState(stored?.seal?.photo ?? false);
  const design = state.history.present;
  const saving = useTemplateSaving({
    bottle,
    kind: 'collar',
    template,
    defaultName: t('admin:newCollarTemplate'),
    watched: [design, background, withSeal, sealPhoto],
    onTemplateIds,
  });

  // The collar as printed: the band, with the seal if switched on; the cut not drawn.
  const surface = useMemo<EditSurface>(
    () => ({
      bleedMm: 0,
      safeMarginMm: 0,
      paper: background,
      shape: { outline: sheet.outline(withSeal, 0), safe: sheet.safeOutline(withSeal) },
      atMostPrintSize: true,
    }),
    [background, sheet, withSeal],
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
          seal: withSeal ? { photo: sealPhoto } : null,
          widthMm: sheet.widthMm,
          heightMm: sheet.heightMm,
          elements: collarElements(design.elements) ?? [],
        },
      },
    }),
    [shape, background, withSeal, sealPhoto, sheet, design.elements],
  );

  function save() {
    const elements = collarElements(design.elements);
    const file =
      elements &&
      collarTemplateFile({
        background,
        seal: withSeal ? { photo: sealPhoto } : null,
        widthMm: sheet.widthMm,
        heightMm: sheet.heightMm,
        elements,
      });
    // Never store what the shop would refuse to show.
    if (!file || !parseCollarTemplateFile(JSON.parse(JSON.stringify(file)), shape)) {
      saving.fail(t('admin:collarInvalid'));
      return;
    }
    void saving.save(file);
  }

  return (
    <section className="admin-panel">
      <TemplateSaveBar backLabel={backLabel} onBack={onBack} saving={saving} onSave={save}>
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
      <p className="editor-hint">
        {t('admin:collarSheet', {
          size: `${String(Math.round(sheet.widthMm))} × ${String(Math.round(sheet.heightMm))} mm`,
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
        textEffects={false}
        maxTextLength={MAX_COLLAR_TEXT_LENGTH}
        surface={surface}
        sheetLayout
        preview={<LazyBottlePreview design={preview} bottle={shape} />}
      />
    </section>
  );
}

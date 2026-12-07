// The collar label in the shop popup's last step, when the bottle has collar templates (the
// owner's plan, 2026-12-05): "No collar label" (preselected) or one of the templates, each shown
// drawn. A chosen template's texts (at most 120 characters each) and its background colour can
// be changed; the rest of the template stays as the shop owner made it.
import { useId, useState } from 'react';
import type { CollarSheet } from '../collar/sheet';
import { useCollarThumbnail } from '../collar/thumbnail';
import type { EditorDispatch } from '../editor/useEditorState';
import { useT } from '../i18n/I18nContext';
import { MAX_COLLAR_TEXT_LENGTH, type CollarTemplate, type Design } from '../model/schema';
import { blobToDataUrl, newId } from '../editor/ids';
import { UploadField } from '../upload/UploadField';
import type { CleanImage } from '../upload/types';
import { INITIAL_CROP, type CropView } from '../upload/crop';
import { SealPhotoCrop, type CropSource } from './SealPhotoCrop';
import type { ShopCollarTemplate } from './config';
import { sealPhotoDiameterMm } from '../collar/seal';

interface CollarChoiceProps {
  collar: Design['collar'];
  templates: readonly ShopCollarTemplate[];
  dispatch: EditorDispatch;
  /** The bottle's collar sheet (the cards' shape, the seal's size). */
  sheet: CollarSheet | null;
  /** The seal photo now in the design (its data URL), to adjust it again. */
  sealPhotoUrl: string | null;
}

const NONE = '';

export function CollarChoice({
  collar,
  templates,
  dispatch,
  sheet,
  sealPhotoUrl,
}: CollarChoiceProps) {
  const t = useT();
  const titleId = useId();
  const hintId = useId();
  const colorId = useId();
  const name = useId();
  const chosen = collar.enabled ? (collar.template ?? null) : null;
  // A design opened from a file may hold a collar the bottle no longer offers: it stays a choice.
  const own = chosen && !templates.some((each) => each.template.id === chosen.id) ? chosen : null;
  // One field per text of the template (on the band, the seal or across both).
  const texts = chosen?.elements.filter((element) => element.type === 'text') ?? [];
  const seal = chosen?.seal ?? null;
  // After "Remove photo", the upload field starts afresh (no old file name or preview).
  const [uploads, setUploads] = useState(0);

  // The photo being fitted into the seal, and where its window starts.
  const [cropping, setCropping] = useState<{ source: CropSource; view: CropView } | null>(null);
  // The uploaded photo behind the seal photo now in the design (while the popup is open), so
  // "Adjust photo" starts again from all of it, not from the cut picture.
  const [uploaded, setUploaded] = useState<{
    source: CropSource;
    view: CropView;
    assetId: string;
  } | null>(null);

  async function startCropping(image: CleanImage) {
    const dataUrl = await blobToDataUrl(image.blob);
    setCropping({ source: { dataUrl, type: image.type }, view: INITIAL_CROP });
  }

  async function applyCrop(image: CleanImage, view: CropView) {
    if (!cropping) return;
    const assetId = newId();
    const dataUrl = await blobToDataUrl(image.blob);
    dispatch({ type: 'setSealPhoto', photo: { assetId, dataUrl } });
    setUploaded({ source: cropping.source, view, assetId });
    setCropping(null);
  }

  function adjust() {
    if (uploaded && uploaded.assetId === collar.sealPhoto) {
      setCropping({ source: uploaded.source, view: uploaded.view });
    } else if (sealPhotoUrl) {
      // A photo from a saved design: only the cut picture is there.
      const type = sealPhotoUrl.startsWith('data:image/jpeg') ? 'image/jpeg' : 'image/png';
      setCropping({ source: { dataUrl: sealPhotoUrl, type }, view: INITIAL_CROP });
    }
  }

  return (
    <section className="editor-section collar-panel" aria-labelledby={titleId}>
      <h2 id={titleId}>{t('editor:collar.title')}</h2>
      <fieldset className="collar-choices" aria-describedby={hintId}>
        <legend>{t('editor:collar.choices')}</legend>
        <p id={hintId} className="editor-hint">
          {t('editor:collar.choicesHint')}
        </p>
        <div className="collar-cards">
          <label className="collar-card">
            <input
              type="radio"
              name={name}
              value={NONE}
              checked={!collar.enabled}
              onChange={() => {
                dispatch({ type: 'chooseCollarTemplate', template: null });
              }}
            />
            <span className="collar-card-name">{t('editor:collar.none')}</span>
          </label>
          {templates.map((each) => (
            <label key={each.template.id} className="collar-card">
              <input
                type="radio"
                name={name}
                value={each.template.id}
                checked={chosen?.id === each.template.id && !own}
                onChange={() => {
                  dispatch({
                    type: 'chooseCollarTemplate',
                    template: each.template,
                    background: each.background,
                  });
                }}
              />
              <CollarPicture template={each.template} background={each.background} sheet={sheet} />
              {/* The name is the shop's own text. */}
              <span className="collar-card-name">{each.name}</span>
            </label>
          ))}
          {own && (
            <label className="collar-card">
              <input type="radio" name={name} value={own.id} checked readOnly />
              <CollarPicture template={own} background={collar.background} sheet={sheet} />
              <span className="collar-card-name">{t('editor:collar.saved')}</span>
            </label>
          )}
        </div>
      </fieldset>
      {chosen && (
        <>
          {texts.map((element, index) => (
            <CollarText
              key={element.id}
              label={
                texts.length === 1
                  ? t('editor:collar.text')
                  : t('editor:collar.templateText', { number: index + 1 })
              }
              value={element.text}
              onChange={(text) => {
                dispatch({ type: 'setCollarTemplateText', elementId: element.id, text });
              }}
            />
          ))}
          {seal?.photo && sheet && (
            <div className="collar-seal-photo">
              <UploadField
                key={uploads}
                label={t('editor:collar.sealPhoto')}
                target="seal"
                // The photo's printed size (inside its frame), for the low-resolution warning.
                labelSize={{
                  widthMm: sealPhotoDiameterMm(sheet.seal.diameterMm),
                  heightMm: sealPhotoDiameterMm(sheet.seal.diameterMm),
                }}
                onImage={(image) => void startCropping(image)}
              />
              <p className="editor-hint">{t('editor:collar.sealPhotoHint')}</p>
              {cropping && (
                <SealPhotoCrop
                  source={cropping.source}
                  view={cropping.view}
                  // The photo's circle in print, inside its frame.
                  diameterMm={sealPhotoDiameterMm(sheet.seal.diameterMm)}
                  onApply={(image, view) => void applyCrop(image, view)}
                  onCancel={() => {
                    setCropping(null);
                    // Nothing used: the upload field starts afresh.
                    if (!collar.sealPhoto) setUploads((count) => count + 1);
                  }}
                />
              )}
              {collar.sealPhoto && !cropping && (
                <div className="seal-crop-buttons">
                  <button type="button" onClick={adjust}>
                    {t('editor:collar.adjustSealPhoto')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'setSealPhoto', photo: null });
                      setUploaded(null);
                      setUploads((count) => count + 1);
                    }}
                  >
                    {t('editor:collar.removeSealPhoto')}
                  </button>
                </div>
              )}
            </div>
          )}
          <div className="editor-field">
            <label htmlFor={colorId}>{t('editor:collar.background')}</label>
            <input
              id={colorId}
              type="color"
              value={collar.background}
              onChange={(event) => {
                dispatch({
                  type: 'setCollar',
                  patch: { background: event.target.value },
                  merge: true,
                });
              }}
            />
          </div>
        </>
      )}
    </section>
  );
}

function CollarText({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
}) {
  const id = useId();
  return (
    <div className="editor-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        value={value}
        maxLength={MAX_COLLAR_TEXT_LENGTH}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </div>
  );
}

/** The template as printed on the bottle's collar sheet, as on the card. */
function CollarPicture({
  template,
  background,
  sheet,
}: {
  template: CollarTemplate;
  background: string;
  sheet: CollarSheet | null;
}) {
  const src = useCollarThumbnail(template, background, sheet);
  return (
    <span
      className="collar-card-picture"
      style={
        sheet ? { aspectRatio: `${String(sheet.widthMm)} / ${String(sheet.heightMm)}` } : undefined
      }
    >
      {src && <img src={src} alt="" />}
    </span>
  );
}

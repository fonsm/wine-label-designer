// The collar label in the shop popup's last step, when the bottle has collar templates (the
// owner's plan, 2026-12-05): "No collar label" (preselected) or one of the templates, each shown
// drawn. A chosen template's texts (at most 120 characters each) and its background colour can
// be changed; the rest of the template stays as the shop owner made it.
import { useId, useMemo, useState } from 'react';
import { collarPreviewDesign } from '../collar/templateFile';
import type { EditorDispatch } from '../editor/useEditorState';
import { useT } from '../i18n/I18nContext';
import { MAX_COLLAR_TEXT_LENGTH, type CollarTemplate, type Design } from '../model/schema';
import { useLiveThumbnail } from '../templates/liveThumbnail';
import { blobToDataUrl, newId } from '../editor/ids';
import { UploadField } from '../upload/UploadField';
import type { CleanImage } from '../upload/types';
import type { ShopCollarTemplate } from './config';

interface CollarChoiceProps {
  collar: Design['collar'];
  templates: readonly ShopCollarTemplate[];
  dispatch: EditorDispatch;
}

const NONE = '';

export function CollarChoice({ collar, templates, dispatch }: CollarChoiceProps) {
  const t = useT();
  const titleId = useId();
  const hintId = useId();
  const colorId = useId();
  const name = useId();
  const chosen = collar.enabled ? (collar.template ?? null) : null;
  // A design opened from a file may hold a collar the bottle no longer offers: it stays a choice.
  const own = chosen && !templates.some((each) => each.template.id === chosen.id) ? chosen : null;
  const texts = chosen?.elements.filter((element) => element.type === 'text') ?? [];
  const seal = chosen?.seal ?? null;
  const sealTexts = seal?.elements.filter((element) => element.type === 'text') ?? [];
  // After "Remove photo", the upload field starts afresh (no old file name or preview).
  const [uploads, setUploads] = useState(0);

  async function addSealPhoto(image: CleanImage) {
    const dataUrl = await blobToDataUrl(image.blob);
    dispatch({ type: 'setSealPhoto', photo: { assetId: newId(), dataUrl } });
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
              <CollarPicture template={each.template} background={each.background} />
              {/* The name is the shop's own text. */}
              <span className="collar-card-name">{each.name}</span>
            </label>
          ))}
          {own && (
            <label className="collar-card">
              <input type="radio" name={name} value={own.id} checked readOnly />
              <CollarPicture template={own} background={collar.background} />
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
          {sealTexts.map((element, index) => (
            <CollarText
              key={element.id}
              label={
                sealTexts.length === 1
                  ? t('editor:collar.sealText')
                  : t('editor:collar.sealTextNumber', { number: index + 1 })
              }
              value={element.text}
              onChange={(text) => {
                dispatch({ type: 'setCollarTemplateText', elementId: element.id, text });
              }}
            />
          ))}
          {seal?.photo && (
            <div className="collar-seal-photo">
              <UploadField
                key={uploads}
                label={t('editor:collar.sealPhoto')}
                target="seal"
                labelSize={{ widthMm: seal.diameterMm, heightMm: seal.diameterMm }}
                onImage={(image) => void addSealPhoto(image)}
              />
              <p className="editor-hint">{t('editor:collar.sealPhotoHint')}</p>
              {collar.sealPhoto && (
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'setSealPhoto', photo: null });
                    setUploads((count) => count + 1);
                  }}
                >
                  {t('editor:collar.removeSealPhoto')}
                </button>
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

/** The template drawn on its background colour, as on the card. */
function CollarPicture({ template, background }: { template: CollarTemplate; background: string }) {
  const design = useMemo(
    () => collarPreviewDesign({ ...template, background }),
    [template, background],
  );
  const src = useLiveThumbnail(design, true);
  return (
    <span
      className="collar-card-picture"
      style={{
        aspectRatio: `${String(design.labelSize.widthMm)} / ${String(design.labelSize.heightMm)}`,
      }}
    >
      {src && <img src={src} alt="" />}
    </span>
  );
}

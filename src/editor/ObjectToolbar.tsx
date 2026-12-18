import { useId, type RefObject } from 'react';
import { graphicInfo } from '../graphics/library';
import { useT } from '../i18n/I18nContext';
import { PHOTO_CLIPS, type GraphicElement, type ImageElement } from '../model/schema';
import {
  ColorTool,
  FloatingToolbar,
  OpacityField,
  OpacityIcon,
  ToolIcon,
  type PositionControl,
} from './FloatingToolbar';
import type { ElementPatch } from './operations';

type Popup = 'opacity' | 'fit' | 'clip';

const PHOTO_FITS: readonly ImageElement['style']['fit'][] = ['cover', 'contain', 'stretch'];

interface ObjectToolbarProps {
  element: GraphicElement | ImageElement;
  /** `merge`: changes in a row to the same field become one undo step. */
  onChange: (patch: ElementPatch, merge: boolean) => void;
  onMakeBackground: () => void;
  areaRef: RefObject<HTMLDivElement | null>;
  bleedMm: number;
  totalWidthMm: number;
  /** The "Position" button's state: the properties panel. */
  position: PositionControl;
  onDelete: () => void;
  /** A photo's "Filter" button (photo styles), when the editor offers styles; else none. */
  style?: {
    open: boolean;
    panelId: string;
    onToggle: () => void;
    setButton: (button: HTMLButtonElement | null) => void;
  } | null;
  /**
   * A photo's own picture (photo spots): "Add photo" for an empty spot, "Replace photo", "Adjust
   * photo" and "Remove photo" for a photo; `onFill` opens the block that fills it and the
   * device's file window, `onAdjust` the cropper. None: no photo upload.
   */
  picture?: {
    open: boolean;
    panelId: string;
    onFill: () => void;
    onAdjust: () => void;
    onRemove: () => void;
    setButton: (button: HTMLButtonElement | null) => void;
  } | null;
}

/**
 * A selected graphic's or photo's settings, in a toolbar floating over the label like the text
 * toolbar (decided by the project owner, 2026-12-15; FloatingToolbar.tsx): the colour of a
 * one-colour graphic, transparency, whether a graphic keeps its proportions, how a photo fills its
 * box, and "Use as background". Its place stays in the properties panel.
 */
export function ObjectToolbar({
  element,
  onChange,
  onMakeBackground,
  areaRef,
  bleedMm,
  totalWidthMm,
  position,
  onDelete,
  style = null,
  picture = null,
}: ObjectToolbarProps) {
  const t = useT();
  const fitName = useId();
  const clipName = useId();
  const empty = element.type === 'image' && element.assetId === null;
  const graphic = element.type === 'graphic' ? graphicInfo(element.graphicId) : undefined;
  const kind = element.type === 'graphic' ? 'graphic' : 'photo';

  return (
    <FloatingToolbar<Popup>
      label={t(`editor:objectToolbar.${kind}`)}
      box={element}
      areaRef={areaRef}
      bleedMm={bleedMm}
      totalWidthMm={totalWidthMm}
      position={position}
      onDelete={onDelete}
      popupLabels={{
        opacity: t('editor:objectToolbar.opacity'),
        fit: t('editor:objectToolbar.fit'),
        clip: t('editor:objectToolbar.clip'),
      }}
      renderPopup={(popup) =>
        popup === 'opacity' ? (
          <OpacityField opacity={element.opacity} onChange={onChange} />
        ) : popup === 'clip' ? (
          element.type === 'image' && (
            <fieldset className="floating-toolbar-choices">
              <legend>{t('editor:objectToolbar.clip')}</legend>
              {PHOTO_CLIPS.map((clip) => (
                <label key={clip}>
                  <input
                    type="radio"
                    name={clipName}
                    value={clip}
                    checked={(element.style.clip ?? 'rect') === clip}
                    onChange={() => {
                      onChange({ imageStyle: { clip } }, false);
                    }}
                  />
                  {t(`editor:objectToolbar.clips.${clip}`)}
                </label>
              ))}
            </fieldset>
          )
        ) : (
          element.type === 'image' && (
            <fieldset className="floating-toolbar-choices">
              <legend>{t('editor:objectToolbar.fit')}</legend>
              {PHOTO_FITS.map((fit) => (
                <label key={fit}>
                  <input
                    type="radio"
                    name={fitName}
                    value={fit}
                    checked={element.style.fit === fit}
                    onChange={() => {
                      onChange({ imageStyle: { fit } }, false);
                    }}
                  />
                  {t(`editor:objectToolbar.fits.${fit}`)}
                </label>
              ))}
            </fieldset>
          )
        )
      }
    >
      {(popupButton) => (
        <div className="floating-toolbar-group">
          {empty && picture && (
            <button
              ref={picture.setButton}
              type="button"
              className="floating-toolbar-button floating-toolbar-text-button"
              aria-expanded={picture.open}
              aria-controls={picture.open ? picture.panelId : undefined}
              onClick={picture.onFill}
            >
              {t('editor:photoSpot.add')}
            </button>
          )}
          {element.type === 'image' && !empty && picture && (
            <>
              <button
                ref={picture.setButton}
                type="button"
                className="floating-toolbar-button"
                aria-label={t('editor:photoSpot.replace')}
                data-tooltip={t('editor:photoSpot.replace')}
                aria-expanded={picture.open}
                aria-controls={picture.open ? picture.panelId : undefined}
                onClick={picture.onFill}
              >
                <ReplaceIcon />
              </button>
              <button
                type="button"
                className="floating-toolbar-button"
                aria-label={t('editor:photoSpot.adjust')}
                data-tooltip={t('editor:photoSpot.adjust')}
                onClick={picture.onAdjust}
              >
                <CropIcon />
              </button>
              <button
                type="button"
                className="floating-toolbar-button"
                aria-label={t('editor:photoSpot.remove')}
                data-tooltip={t('editor:photoSpot.remove')}
                onClick={picture.onRemove}
              >
                <RemovePictureIcon />
              </button>
            </>
          )}
          {element.type === 'graphic' && graphic?.colors === 'one' && (
            <ColorTool
              label={t('editor:fields.color')}
              color={element.style.color ?? graphic.defaultColor ?? '#000000'}
              face={
                <span
                  className="floating-toolbar-swatch"
                  aria-hidden="true"
                  style={{
                    background: (element.style.color ?? graphic.defaultColor ?? '#000000').slice(
                      0,
                      7,
                    ),
                  }}
                />
              }
              onChange={(color) => {
                onChange({ graphicStyle: { color } }, true);
              }}
            />
          )}
          {popupButton('opacity', <OpacityIcon />)}
          {element.type === 'graphic' ? (
            <button
              type="button"
              className="floating-toolbar-button"
              aria-label={t('editor:objectToolbar.keepRatio')}
              data-tooltip={t('editor:objectToolbar.keepRatio')}
              aria-pressed={element.style.fit === 'contain'}
              onClick={() => {
                onChange(
                  {
                    graphicStyle: { fit: element.style.fit === 'contain' ? 'stretch' : 'contain' },
                  },
                  false,
                );
              }}
            >
              <KeepRatioIcon />
            </button>
          ) : (
            <>
              {popupButton('fit', <FitIcon />)}
              {popupButton('clip', <ClipIcon />)}
            </>
          )}
          <button
            type="button"
            className="floating-toolbar-button floating-toolbar-text-button"
            onClick={onMakeBackground}
          >
            {t('editor:useAsBackground')}
          </button>
          {element.type === 'image' && style && (
            <button
              ref={style.setButton}
              type="button"
              className="floating-toolbar-button floating-toolbar-text-button"
              aria-expanded={style.open}
              aria-controls={style.open ? style.panelId : undefined}
              onClick={style.onToggle}
            >
              {t('editor:style.button')}
            </button>
          )}
        </div>
      )}
    </FloatingToolbar>
  );
}

/** A box with arrows at two corners, and a lock between. */
function KeepRatioIcon() {
  return (
    <ToolIcon>
      <rect x="3" y="5" width="14" height="10" rx="1.5" />
      <path d="M7.5 10.5h5v3h-5zM8.5 10.5V9a1.5 1.5 0 0 1 3 0v1.5" />
    </ToolIcon>
  );
}

/** A picture (a mountain and a sun) in a frame. */
function FitIcon() {
  return (
    <ToolIcon>
      <rect x="2.5" y="4" width="15" height="12" rx="1.5" />
      <path d="M4.5 14l4-4.5 3 3 2-2 2.5 3.5" />
      <circle cx="13" cy="7.5" r="1.2" />
    </ToolIcon>
  );
}

/** A photo's outline: an arch over a rounded frame. */
function ClipIcon() {
  return (
    <ToolIcon>
      <path d="M5 17V9a5 5 0 0 1 10 0v8z" />
    </ToolIcon>
  );
}

/** A picture with two arrows turning round: another photo in its place. */
function ReplaceIcon() {
  return (
    <ToolIcon>
      <rect x="2.5" y="5" width="10" height="8" rx="1" />
      <path d="M4 11.5l2.5-3 2 2 1.5-1.5 1.5 2.5" />
      <path d="M14.5 6.5a4 4 0 0 1 1 6.5M16.5 14.5l-1 -1.5 1.8-.6" />
    </ToolIcon>
  );
}

/** Two overlapping corners: the part of the photo that shows. */
function CropIcon() {
  return (
    <ToolIcon>
      <path d="M6 2.5V14h11.5M2.5 6H14v11.5" />
    </ToolIcon>
  );
}

/** A picture with a cross: the photo goes, its place stays. */
function RemovePictureIcon() {
  return (
    <ToolIcon>
      <rect x="2.5" y="4" width="15" height="12" rx="1.5" strokeDasharray="2 2" />
      <path d="M7.5 7.5l5 5M12.5 7.5l-5 5" />
    </ToolIcon>
  );
}

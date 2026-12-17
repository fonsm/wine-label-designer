import { useId, type RefObject } from 'react';
import { graphicInfo } from '../graphics/library';
import { useT } from '../i18n/I18nContext';
import type { GraphicElement, ImageElement } from '../model/schema';
import {
  ColorTool,
  FloatingToolbar,
  OpacityField,
  OpacityIcon,
  ToolIcon,
  type PositionControl,
} from './FloatingToolbar';
import type { ElementPatch } from './operations';

type Popup = 'opacity' | 'fit';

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
  /** A photo's "Style" button (photo styles), when the editor offers styles; else none. */
  style?: {
    open: boolean;
    panelId: string;
    onToggle: () => void;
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
}: ObjectToolbarProps) {
  const t = useT();
  const fitName = useId();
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
      }}
      renderPopup={(popup) =>
        popup === 'opacity' ? (
          <OpacityField opacity={element.opacity} onChange={onChange} />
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
            popupButton('fit', <FitIcon />)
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

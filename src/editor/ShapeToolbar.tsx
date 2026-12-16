import { useId, type RefObject } from 'react';
import { useT } from '../i18n/I18nContext';
import type { ShapeElement } from '../model/schema';
import {
  FloatingToolbar,
  OpacityField,
  OpacityIcon,
  ToolIcon,
  type PositionControl,
} from './FloatingToolbar';
import { NumberField } from './NumberField';
import type { ElementPatch } from './operations';

type Popup = 'fill' | 'stroke' | 'corners' | 'opacity';

/** The colour a fill or line starts with when it is switched on and there is no other. */
const FIRST_COLOR = '#000000';
/** The line width (mm) a line starts with when it is switched on and had none. */
const FIRST_STROKE_WIDTH_MM = 0.5;
const MAX_STROKE_WIDTH_MM = 100;

interface ShapeToolbarProps {
  element: ShapeElement;
  /** `merge`: changes in a row to the same field become one undo step. */
  onChange: (patch: ElementPatch, merge: boolean) => void;
  onMakeBackground: () => void;
  areaRef: RefObject<HTMLDivElement | null>;
  bleedMm: number;
  totalWidthMm: number;
  /** The "Position" button's state: the properties panel. */
  position: PositionControl;
  onDelete: () => void;
}

/**
 * A selected shape's look (a box, circle or line, as the templates use them), in a toolbar
 * floating over the label like the others (decided by the project owner, 2026-12-15;
 * FloatingToolbar.tsx): fill (or none), line (or none, but a line always has one), line width,
 * rounded corners for boxes, transparency, and "Use as background" for boxes. All of it was in the
 * design file format already. Its place stays in the properties panel.
 */
export function ShapeToolbar({
  element,
  onChange,
  onMakeBackground,
  areaRef,
  bleedMm,
  totalWidthMm,
  position,
  onDelete,
}: ShapeToolbarProps) {
  const t = useT();
  const ids = { fillOn: useId(), fill: useId(), strokeOn: useId(), stroke: useId() };
  const { style, shape } = element;
  const setStyle = (patch: Partial<ShapeElement['style']>, merge: boolean) => {
    onChange({ shapeStyle: patch }, merge);
  };
  // A colour picked keeps the colour's transparency (the last two digits), if it has one.
  const withAlpha = (picked: string, current: string | null) => picked + (current?.slice(7) ?? '');

  const popupLabels: Record<Popup, string> = {
    fill: t('editor:shapeToolbar.fill'),
    stroke: t('editor:shapeToolbar.stroke'),
    corners: t('editor:shapeToolbar.corners'),
    opacity: t('editor:shapeToolbar.opacity'),
  };

  return (
    <FloatingToolbar<Popup>
      label={t('editor:shapeToolbar.label')}
      box={element}
      areaRef={areaRef}
      bleedMm={bleedMm}
      totalWidthMm={totalWidthMm}
      position={position}
      onDelete={onDelete}
      popupLabels={popupLabels}
      renderPopup={(popup) => {
        switch (popup) {
          case 'fill':
            return (
              <>
                <label className="floating-toolbar-check" htmlFor={ids.fillOn}>
                  <input
                    id={ids.fillOn}
                    type="checkbox"
                    checked={style.fill !== null}
                    onChange={(event) => {
                      setStyle(
                        { fill: event.target.checked ? (style.stroke ?? FIRST_COLOR) : null },
                        false,
                      );
                    }}
                  />
                  {t('editor:shapeToolbar.fillOn')}
                </label>
                <div className="editor-field">
                  <label htmlFor={ids.fill}>{t('editor:fields.fillColor')}</label>
                  <input
                    id={ids.fill}
                    type="color"
                    disabled={style.fill === null}
                    value={(style.fill ?? style.stroke ?? FIRST_COLOR).slice(0, 7)}
                    onChange={(event) => {
                      setStyle({ fill: withAlpha(event.target.value, style.fill) }, true);
                    }}
                  />
                </div>
              </>
            );
          case 'stroke':
            return (
              <>
                {/* A line is nothing but its line: it can not be switched off. */}
                {shape !== 'line' && (
                  <label className="floating-toolbar-check" htmlFor={ids.strokeOn}>
                    <input
                      id={ids.strokeOn}
                      type="checkbox"
                      checked={style.stroke !== null}
                      onChange={(event) => {
                        setStyle(
                          event.target.checked
                            ? {
                                stroke: style.fill ?? FIRST_COLOR,
                                strokeWidthMm: style.strokeWidthMm || FIRST_STROKE_WIDTH_MM,
                              }
                            : { stroke: null },
                          false,
                        );
                      }}
                    />
                    {t('editor:shapeToolbar.strokeOn')}
                  </label>
                )}
                <div className="editor-field">
                  <label htmlFor={ids.stroke}>{t('editor:fields.strokeColor')}</label>
                  <input
                    id={ids.stroke}
                    type="color"
                    disabled={style.stroke === null}
                    value={(style.stroke ?? style.fill ?? FIRST_COLOR).slice(0, 7)}
                    onChange={(event) => {
                      setStyle({ stroke: withAlpha(event.target.value, style.stroke) }, true);
                    }}
                  />
                </div>
                <NumberField
                  label={t('editor:fields.strokeWidth')}
                  value={style.strokeWidthMm}
                  step={0.1}
                  min={0}
                  max={MAX_STROKE_WIDTH_MM}
                  onCommit={(strokeWidthMm) => {
                    if (strokeWidthMm >= 0 && strokeWidthMm <= MAX_STROKE_WIDTH_MM)
                      setStyle({ strokeWidthMm }, true);
                  }}
                />
              </>
            );
          case 'corners':
            return (
              <NumberField
                label={t('editor:fields.cornerRadius')}
                value={style.cornerRadiusMm}
                step={0.5}
                min={0}
                onCommit={(cornerRadiusMm) => {
                  if (cornerRadiusMm >= 0) setStyle({ cornerRadiusMm }, true);
                }}
              />
            );
          case 'opacity':
            return <OpacityField opacity={element.opacity} onChange={onChange} />;
        }
      }}
    >
      {(popupButton) => (
        <div className="floating-toolbar-group">
          {shape !== 'line' &&
            popupButton(
              'fill',
              <span
                className={
                  style.fill === null
                    ? 'floating-toolbar-swatch floating-toolbar-swatch-none'
                    : 'floating-toolbar-swatch'
                }
                aria-hidden="true"
                style={style.fill === null ? undefined : { background: style.fill.slice(0, 7) }}
              />,
            )}
          {popupButton('stroke', <StrokeIcon color={style.stroke} />)}
          {shape === 'rect' && popupButton('corners', <CornersIcon />)}
          {popupButton('opacity', <OpacityIcon />)}
          {shape === 'rect' && (
            <button
              type="button"
              className="floating-toolbar-button floating-toolbar-text-button"
              onClick={onMakeBackground}
            >
              {t('editor:useAsBackground')}
            </button>
          )}
        </div>
      )}
    </FloatingToolbar>
  );
}

/** A ring in the line's colour (crossed out without a line). */
function StrokeIcon({ color }: { color: string | null }) {
  return (
    <ToolIcon>
      <circle
        cx="10"
        cy="10"
        r="6.5"
        stroke={color?.slice(0, 7) ?? 'currentColor'}
        strokeWidth="2.5"
      />
      {color === null && <path d="M4 16L16 4" />}
    </ToolIcon>
  );
}

/** A box corner, rounded. */
function CornersIcon() {
  return (
    <ToolIcon>
      <path d="M4 16V10a6 6 0 0 1 6-6h6" />
      <path d="M4 16h2M16 4v2" />
    </ToolIcon>
  );
}

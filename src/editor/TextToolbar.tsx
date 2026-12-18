import { useId, useState, type RefObject } from 'react';
import { useT } from '../i18n/I18nContext';
import { FONTS, type FontInfo } from '../fonts/fonts';
import {
  MAX_CURVE_DEG,
  MAX_LETTER_SPACING_EM,
  MIN_LETTER_SPACING_EM,
  VERTICAL_ALIGNS,
  type TextElement,
} from '../model/schema';
import { formatNumber } from '../util/numbers';
import { NumberField } from './NumberField';
import type { ElementPatch } from './operations';
import { ColorTool, FloatingToolbar, ToolIcon, type PositionControl } from './FloatingToolbar';

const FONT_GROUPS: readonly FontInfo['fallback'][] = ['serif', 'sans-serif', 'cursive'];
const ALIGN_ORDER: readonly TextElement['style']['align'][] = ['left', 'center', 'right'];

type VerticalAlign = (typeof VERTICAL_ALIGNS)[number];

type Popup = 'spacing' | 'curve';

interface TextToolbarProps {
  element: TextElement;
  /** `merge`: changes in a row to the same field become one undo step. */
  onChange: (patch: ElementPatch, merge: boolean) => void;
  /** The box around the label canvas, which the toolbar floats in. */
  areaRef: RefObject<HTMLDivElement | null>;
  /** The design's bleed and its whole width with bleed (mm), to place the toolbar. */
  bleedMm: number;
  totalWidthMm: number;
  /** The "Position" button's state: the properties panel. */
  position: PositionControl;
  onDelete: () => void;
  /**
   * The "Effects" button's state: the block below the layers (TextEffectsPanel.tsx). Null for a
   * collar template's texts, whose format has no effects.
   */
  effects?: PositionControl | null;
}

/**
 * The selected text's styles, in a toolbar floating over the label (decided by the project owner,
 * 2026-12-15, after Canva's; FloatingToolbar.tsx): font, size, colour, bold, italic, alignment,
 * vertical alignment (2026-12-16; not for a curved text, which is centred on its arc), and letter
 * spacing and curve in small pop-ups. The effects (2026-12-18) and the text's place open as blocks
 * below the layers.
 */
export function TextToolbar({
  element,
  onChange,
  areaRef,
  bleedMm,
  totalWidthMm,
  position,
  onDelete,
  effects = null,
}: TextToolbarProps) {
  const t = useT();
  const curveHintId = useId();
  const { style } = element;
  const setStyle = (patch: Partial<TextElement['style']>, merge = false) => {
    onChange({ style: patch }, merge);
  };
  const knownFont = FONTS.some((font) => font.family === style.fontFamily);
  const nextAlign =
    ALIGN_ORDER[(ALIGN_ORDER.indexOf(style.align) + 1) % ALIGN_ORDER.length] ?? 'left';
  const verticalAlign: VerticalAlign = style.verticalAlign ?? 'top';
  const nextVerticalAlign =
    VERTICAL_ALIGNS[(VERTICAL_ALIGNS.indexOf(verticalAlign) + 1) % VERTICAL_ALIGNS.length] ?? 'top';
  const verticalLabel = `${t('editor:fields.verticalAlign')}: ${t(`editor:verticalAlign.${verticalAlign}`)}`;

  return (
    <FloatingToolbar<Popup>
      label={t('editor:textToolbar.label')}
      box={element}
      areaRef={areaRef}
      bleedMm={bleedMm}
      totalWidthMm={totalWidthMm}
      position={position}
      onDelete={onDelete}
      popupLabels={{
        spacing: t('editor:textToolbar.spacing'),
        curve: t('editor:textToolbar.curve'),
      }}
      renderPopup={(popup) =>
        popup === 'spacing' ? (
          <NumberField
            label={t('editor:fields.letterSpacing')}
            value={Math.round(style.letterSpacingEm * 100)}
            step={5}
            min={MIN_LETTER_SPACING_EM * 100}
            max={MAX_LETTER_SPACING_EM * 100}
            onCommit={(percent) => {
              const letterSpacingEm = percent / 100;
              if (
                letterSpacingEm >= MIN_LETTER_SPACING_EM &&
                letterSpacingEm <= MAX_LETTER_SPACING_EM
              )
                setStyle({ letterSpacingEm }, true);
            }}
          />
        ) : (
          <>
            <NumberField
              label={t('editor:fields.curve')}
              value={style.curveDeg}
              step={15}
              min={-MAX_CURVE_DEG}
              max={MAX_CURVE_DEG}
              describedBy={style.curveDeg !== 0 ? curveHintId : undefined}
              onCommit={(curveDeg) => {
                if (Math.abs(curveDeg) <= MAX_CURVE_DEG) setStyle({ curveDeg }, true);
              }}
            />
            {style.curveDeg !== 0 && (
              <p id={curveHintId} className="editor-hint">
                {t('editor:curveHint')}
              </p>
            )}
          </>
        )
      }
    >
      {(popupButton) => (
        <>
          <div className="floating-toolbar-group">
            <select
              className="floating-toolbar-font"
              aria-label={t('editor:fields.font')}
              value={style.fontFamily}
              onChange={(event) => {
                setStyle({ fontFamily: event.target.value });
              }}
            >
              {!knownFont && <option value={style.fontFamily}>{style.fontFamily}</option>}
              {FONT_GROUPS.map((group) => (
                <optgroup key={group} label={t(`editor:fontGroups.${group}`)}>
                  {FONTS.filter((font) => font.fallback === group).map((font) => (
                    <option key={font.family} value={font.family}>
                      {font.family}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <div className="floating-toolbar-size">
              <button
                type="button"
                className="floating-toolbar-button"
                aria-label={t('editor:textToolbar.smaller')}
                data-tooltip={t('editor:textToolbar.smaller')}
                disabled={style.fontSizePt <= 1}
                onClick={() => {
                  setStyle({ fontSizePt: Math.max(1, style.fontSizePt - 1) }, true);
                }}
              >
                −
              </button>
              <SizeInput
                label={t('editor:fields.fontSize')}
                value={style.fontSizePt}
                onCommit={(fontSizePt) => {
                  setStyle({ fontSizePt }, true);
                }}
              />
              <button
                type="button"
                className="floating-toolbar-button"
                aria-label={t('editor:textToolbar.larger')}
                data-tooltip={t('editor:textToolbar.larger')}
                onClick={() => {
                  setStyle({ fontSizePt: style.fontSizePt + 1 }, true);
                }}
              >
                +
              </button>
            </div>
            <ColorTool
              label={t('editor:fields.color')}
              color={style.color}
              face={
                <>
                  <span aria-hidden="true">{t('editor:textToolbar.colorLetter')}</span>
                  <span
                    className="floating-toolbar-color-bar"
                    aria-hidden="true"
                    style={{ background: style.color.slice(0, 7) }}
                  />
                </>
              }
              onChange={(color) => {
                setStyle({ color }, true);
              }}
            />
          </div>
          <div className="floating-toolbar-group">
            <button
              type="button"
              className="floating-toolbar-button floating-toolbar-bold"
              aria-label={t('editor:fields.bold')}
              data-tooltip={t('editor:fields.bold')}
              aria-pressed={style.fontWeight === 'bold'}
              onClick={() => {
                setStyle({ fontWeight: style.fontWeight === 'bold' ? 'normal' : 'bold' });
              }}
            >
              {t('editor:textToolbar.boldLetter')}
            </button>
            <button
              type="button"
              className="floating-toolbar-button floating-toolbar-italic"
              aria-label={t('editor:fields.italic')}
              data-tooltip={t('editor:fields.italic')}
              aria-pressed={style.fontStyle === 'italic'}
              onClick={() => {
                setStyle({ fontStyle: style.fontStyle === 'italic' ? 'normal' : 'italic' });
              }}
            >
              {t('editor:textToolbar.italicLetter')}
            </button>
            <button
              type="button"
              className="floating-toolbar-button"
              aria-label={`${t('editor:fields.align')}: ${t(`editor:align.${style.align}`)}`}
              data-tooltip={`${t('editor:fields.align')}: ${t(`editor:align.${style.align}`)}`}
              onClick={() => {
                setStyle({ align: nextAlign });
              }}
            >
              <AlignIcon align={style.align} />
            </button>
            {style.curveDeg === 0 && (
              <button
                type="button"
                className="floating-toolbar-button"
                aria-label={verticalLabel}
                data-tooltip={verticalLabel}
                onClick={() => {
                  setStyle({ verticalAlign: nextVerticalAlign });
                }}
              >
                <VerticalAlignIcon align={verticalAlign} />
              </button>
            )}
            {popupButton('spacing', <SpacingIcon />)}
            {popupButton('curve', <CurveIcon />)}
            {effects && (
              <button
                ref={effects.setButton}
                type="button"
                className="floating-toolbar-button"
                aria-label={t('editor:textToolbar.effects')}
                data-tooltip={t('editor:textToolbar.effects')}
                aria-expanded={effects.open}
                aria-controls={effects.open ? effects.panelId : undefined}
                onClick={effects.onToggle}
              >
                <EffectsIcon />
              </button>
            )}
          </div>
        </>
      )}
    </FloatingToolbar>
  );
}

/** The font size, typed in. Incomplete input is kept as a draft, as in NumberField. */
function SizeInput({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: number;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      inputMode="decimal"
      className="floating-toolbar-size-input"
      aria-label={label}
      step={1}
      min={1}
      value={draft ?? formatNumber(value)}
      onChange={(event) => {
        const text = event.target.value;
        setDraft(text);
        const number = Number(text);
        if (text.trim() !== '' && Number.isFinite(number) && number > 0) onCommit(number);
      }}
      onBlur={() => {
        setDraft(null);
      }}
    />
  );
}

/** Four lines, short ones on the side the text lines up on. */
function AlignIcon({ align }: { align: TextElement['style']['align'] }) {
  const line = (y: number, long: boolean) => {
    const width = long ? 14 : 9;
    const x = align === 'left' ? 3 : align === 'right' ? 17 - width : 10 - width / 2;
    return <path key={y} d={`M${String(x)} ${String(y)}h${String(width)}`} />;
  };
  return <ToolIcon>{[line(4, true), line(8, false), line(12, true), line(16, false)]}</ToolIcon>;
}

/** A box with two lines at its top, in its middle or at its bottom. */
function VerticalAlignIcon({ align }: { align: VerticalAlign }) {
  const y = align === 'top' ? 6 : align === 'middle' ? 9 : 12;
  return (
    <ToolIcon>
      <path d="M3 3h14M3 17h14" />
      <path d={`M6 ${String(y)}h8M7 ${String(y + 3)}h6`} />
    </ToolIcon>
  );
}

/** A letter between two arrows pointing apart. */
function SpacingIcon() {
  return (
    <ToolIcon>
      <path d="M7 12l3-8 3 8M8.2 9h3.6" />
      <path d="M2 16h16M4 14l-2 2 2 2M16 14l2 2-2 2" />
    </ToolIcon>
  );
}

/** A text line bent into an arc. */
function CurveIcon() {
  return (
    <ToolIcon>
      <path d="M3 15c3-8 11-8 14 0" />
      <path d="M3 11c1.5-2 3-3 4.5-3.6M12.5 7.4c1.5.6 3 1.6 4.5 3.6" strokeDasharray="0.5 2.5" />
    </ToolIcon>
  );
}

/** A letter with an outline and a block behind it. */
function EffectsIcon() {
  return (
    <ToolIcon>
      <path d="M5.5 15.5l4.5-12 4.5 12M7.2 11h5.6" />
      <path d="M8 17.5h9.5M15.5 13.5l2 4" opacity="0.5" />
    </ToolIcon>
  );
}

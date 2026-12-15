import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { useT } from '../i18n/I18nContext';
import { FONTS, type FontInfo } from '../fonts/fonts';
import {
  MAX_CURVE_DEG,
  MAX_LETTER_SPACING_EM,
  MIN_LETTER_SPACING_EM,
  type TextElement,
} from '../model/schema';
import { formatNumber } from '../util/numbers';
import { NumberField } from './NumberField';
import type { ElementPatch } from './operations';
import { textBoundsPx, toolbarSide } from './toolbarPlacement';

const FONT_GROUPS: readonly FontInfo['fallback'][] = ['serif', 'sans-serif', 'cursive'];
const ALIGN_ORDER: readonly TextElement['style']['align'][] = ['left', 'center', 'right'];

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
}

/**
 * The selected text's styles, in a toolbar floating over the label (decided by the project owner,
 * 2026-12-15, after Canva's): font, size, colour, bold, italic, alignment, and letter spacing and
 * curve in small pop-ups. It floats over the top edge of the label, or over the bottom edge when
 * it would hide the text (toolbarPlacement.ts). The text itself and its place stay in the
 * properties panel. Re-mounted per element (key), so a pop-up never stays open for another one.
 */
export function TextToolbar({
  element,
  onChange,
  areaRef,
  bleedMm,
  totalWidthMm,
}: TextToolbarProps) {
  const t = useT();
  const barRef = useRef<HTMLDivElement>(null);
  const popupButtons = useRef(new Map<Popup, HTMLButtonElement>());
  const [popup, setPopup] = useState<Popup | null>(null);
  const [side, setSide] = useState<'top' | 'bottom'>('top');
  const [areaSize, setAreaSize] = useState(0);
  const popupId = useId();
  const curveHintId = useId();
  const { style } = element;
  const setStyle = (patch: Partial<TextElement['style']>, merge = false) => {
    onChange({ style: patch }, merge);
  };

  // A click outside the toolbar closes a pop-up, as in most tools. (composedPath: the editor can
  // be in a shadow root, where the document only sees the shop popup's host as the target.)
  useEffect(() => {
    if (!popup) return;
    const closeOutside = (event: PointerEvent) => {
      const bar = barRef.current;
      if (bar && !event.composedPath().includes(bar)) setPopup(null);
    };
    document.addEventListener('pointerdown', closeOutside, true);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
    };
  }, [popup]);

  // Follow the label's size (the window, the popup's layout).
  useLayoutEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const observer = new ResizeObserver(() => {
      setAreaSize(area.offsetWidth * 10_000 + area.offsetHeight);
    });
    observer.observe(area);
    return () => {
      observer.disconnect();
    };
  }, [areaRef]);

  // Over the top edge, unless the text is there (the pop-ups do not count: they close again).
  useLayoutEffect(() => {
    const area = areaRef.current;
    const bar = barRef.current;
    if (!area || !bar || area.offsetWidth === 0) return;
    const pxPerMm = area.offsetWidth / totalWidthMm;
    setSide(
      toolbarSide(textBoundsPx(element, pxPerMm, bleedMm), bar.offsetHeight, area.offsetHeight),
    );
  }, [areaRef, element, bleedMm, totalWidthMm, areaSize]);

  function togglePopup(which: Popup) {
    setPopup((open) => (open === which ? null : which));
  }

  function closePopup(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape' || !popup) return;
    // Only the pop-up closes, not the shop's popup around the editor.
    event.preventDefault();
    event.stopPropagation();
    popupButtons.current.get(popup)?.focus();
    setPopup(null);
  }

  const knownFont = FONTS.some((font) => font.family === style.fontFamily);
  const nextAlign =
    ALIGN_ORDER[(ALIGN_ORDER.indexOf(style.align) + 1) % ALIGN_ORDER.length] ?? 'left';

  const popupButton = (which: Popup, icon: ReactNode) => (
    <button
      ref={(button) => {
        if (button) popupButtons.current.set(which, button);
        else popupButtons.current.delete(which);
      }}
      type="button"
      className="text-toolbar-button"
      aria-label={t(`editor:textToolbar.${which}`)}
      title={t(`editor:textToolbar.${which}`)}
      aria-expanded={popup === which}
      aria-controls={popup === which ? popupId : undefined}
      onClick={() => {
        togglePopup(which);
      }}
    >
      {icon}
    </button>
  );

  return (
    <div
      ref={barRef}
      className={`text-toolbar text-toolbar-${side}`}
      role="toolbar"
      aria-label={t('editor:textToolbar.label')}
      onKeyDown={closePopup}
    >
      <div className="text-toolbar-group">
        <select
          className="text-toolbar-font"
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
        <div className="text-toolbar-size">
          <button
            type="button"
            className="text-toolbar-button"
            aria-label={t('editor:textToolbar.smaller')}
            title={t('editor:textToolbar.smaller')}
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
            className="text-toolbar-button"
            aria-label={t('editor:textToolbar.larger')}
            title={t('editor:textToolbar.larger')}
            onClick={() => {
              setStyle({ fontSizePt: style.fontSizePt + 1 }, true);
            }}
          >
            +
          </button>
        </div>
        {/* The colour input lies over the "A", invisible: a click on it opens the picker. */}
        <span className="text-toolbar-button text-toolbar-color" title={t('editor:fields.color')}>
          <span aria-hidden="true">{t('editor:textToolbar.colorLetter')}</span>
          <span
            className="text-toolbar-color-bar"
            aria-hidden="true"
            style={{ background: style.color.slice(0, 7) }}
          />
          <input
            type="color"
            aria-label={t('editor:fields.color')}
            value={style.color.slice(0, 7)}
            onChange={(event) => {
              setStyle({ color: event.target.value }, true);
            }}
          />
        </span>
      </div>
      <div className="text-toolbar-group">
        <button
          type="button"
          className="text-toolbar-button text-toolbar-bold"
          aria-label={t('editor:fields.bold')}
          title={t('editor:fields.bold')}
          aria-pressed={style.fontWeight === 'bold'}
          onClick={() => {
            setStyle({ fontWeight: style.fontWeight === 'bold' ? 'normal' : 'bold' });
          }}
        >
          {t('editor:textToolbar.boldLetter')}
        </button>
        <button
          type="button"
          className="text-toolbar-button text-toolbar-italic"
          aria-label={t('editor:fields.italic')}
          title={t('editor:fields.italic')}
          aria-pressed={style.fontStyle === 'italic'}
          onClick={() => {
            setStyle({ fontStyle: style.fontStyle === 'italic' ? 'normal' : 'italic' });
          }}
        >
          {t('editor:textToolbar.italicLetter')}
        </button>
        <button
          type="button"
          className="text-toolbar-button"
          aria-label={`${t('editor:fields.align')}: ${t(`editor:align.${style.align}`)}`}
          title={`${t('editor:fields.align')}: ${t(`editor:align.${style.align}`)}`}
          onClick={() => {
            setStyle({ align: nextAlign });
          }}
        >
          <AlignIcon align={style.align} />
        </button>
        {popupButton('spacing', <SpacingIcon />)}
        {popupButton('curve', <CurveIcon />)}
      </div>
      {popup && (
        <div
          id={popupId}
          className="text-toolbar-popup"
          role="group"
          aria-label={t(`editor:textToolbar.${popup}`)}
        >
          {popup === 'spacing' ? (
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
          )}
        </div>
      )}
    </div>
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
      className="text-toolbar-size-input"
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

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="text-toolbar-icon"
      viewBox="0 0 20 20"
      width="20"
      height="20"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

/** Four lines, short ones on the side the text lines up on. */
function AlignIcon({ align }: { align: TextElement['style']['align'] }) {
  const line = (y: number, long: boolean) => {
    const width = long ? 14 : 9;
    const x = align === 'left' ? 3 : align === 'right' ? 17 - width : 10 - width / 2;
    return <path key={y} d={`M${String(x)} ${String(y)}h${String(width)}`} />;
  };
  return <Icon>{[line(4, true), line(8, false), line(12, true), line(16, false)]}</Icon>;
}

/** A letter between two arrows pointing apart. */
function SpacingIcon() {
  return (
    <Icon>
      <path d="M7 12l3-8 3 8M8.2 9h3.6" />
      <path d="M2 16h16M4 14l-2 2 2 2M16 14l2 2-2 2" />
    </Icon>
  );
}

/** A text line bent into an arc. */
function CurveIcon() {
  return (
    <Icon>
      <path d="M3 15c3-8 11-8 14 0" />
      <path d="M3 11c1.5-2 3-3 4.5-3.6M12.5 7.4c1.5.6 3 1.6 4.5 3.6" strokeDasharray="0.5 2.5" />
    </Icon>
  );
}

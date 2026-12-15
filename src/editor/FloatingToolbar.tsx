import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { useT } from '../i18n/I18nContext';
import { NumberField } from './NumberField';
import type { ElementPatch } from './operations';
import { textBoundsPx, toolbarSide } from './toolbarPlacement';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

/** The "Position" button, which opens and closes the properties panel (PropertiesPanel.tsx). */
export interface PositionControl {
  open: boolean;
  /** The panel's id, for `aria-controls`. */
  panelId: string;
  onToggle: () => void;
  /** Gets the button, to give it the focus back when the panel closes. */
  setButton: (button: HTMLButtonElement | null) => void;
}

interface FloatingToolbarProps<P extends string> {
  /** The toolbar's accessible name. */
  label: string;
  /** The selected element's box, which the toolbar must not hide. */
  box: Box;
  /** The box around the label canvas, which the toolbar floats in. */
  areaRef: RefObject<HTMLDivElement | null>;
  /** The design's bleed and its whole width with bleed (mm), to place the toolbar. */
  bleedMm: number;
  totalWidthMm: number;
  /** The pop-ups' names (their buttons' and groups' accessible names). */
  popupLabels: Record<P, string>;
  renderPopup: (which: P) => ReactNode;
  position: PositionControl;
  /** The tools; `popupButton` makes the button that opens and closes a pop-up. */
  children: (popupButton: (which: P, icon: ReactNode) => ReactNode) => ReactNode;
}

/**
 * A toolbar floating over the label for the selected element (decided by the project owner,
 * 2026-12-15, after Canva's): over the top edge of the label, so the label never moves, or over
 * the bottom edge when it would hide the element (toolbarPlacement.ts). Small pop-ups open from
 * it, one at a time; Escape or a click outside the toolbar closes them. Re-mount it per element
 * (key), so a pop-up never stays open for another one. Used by TextToolbar and ObjectToolbar.
 */
export function FloatingToolbar<P extends string>({
  label,
  box,
  areaRef,
  bleedMm,
  totalWidthMm,
  popupLabels,
  renderPopup,
  position,
  children,
}: FloatingToolbarProps<P>) {
  const t = useT();
  const { open: positionOpen, panelId, onToggle, setButton } = position;
  const barRef = useRef<HTMLDivElement>(null);
  const popupButtons = useRef(new Map<P, HTMLButtonElement>());
  const [popup, setPopup] = useState<P | null>(null);
  const [side, setSide] = useState<'top' | 'bottom'>('top');
  const [areaSize, setAreaSize] = useState(0);
  const popupId = useId();
  const { x, y, width, height, rotation } = box;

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

  // Over the top edge, unless the element is there (the pop-ups do not count: they close again).
  useLayoutEffect(() => {
    const area = areaRef.current;
    const bar = barRef.current;
    if (!area || !bar || area.offsetWidth === 0) return;
    const pxPerMm = area.offsetWidth / totalWidthMm;
    const bounds = textBoundsPx({ x, y, width, height, rotation }, pxPerMm, bleedMm);
    setSide(toolbarSide(bounds, bar.offsetHeight, area.offsetHeight));
  }, [areaRef, x, y, width, height, rotation, bleedMm, totalWidthMm, areaSize]);

  function closeOnEscape(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape' || !popup) return;
    // Only the pop-up closes, not the shop's popup around the editor.
    event.preventDefault();
    event.stopPropagation();
    popupButtons.current.get(popup)?.focus();
    setPopup(null);
  }

  const popupButton = (which: P, icon: ReactNode) => (
    <button
      key={which}
      ref={(button) => {
        if (button) popupButtons.current.set(which, button);
        else popupButtons.current.delete(which);
      }}
      type="button"
      className="floating-toolbar-button"
      aria-label={popupLabels[which]}
      title={popupLabels[which]}
      aria-expanded={popup === which}
      aria-controls={popup === which ? popupId : undefined}
      onClick={() => {
        setPopup((open) => (open === which ? null : which));
      }}
    >
      {icon}
    </button>
  );

  return (
    <div
      ref={barRef}
      className={`floating-toolbar floating-toolbar-${side}`}
      role="toolbar"
      aria-label={label}
      onKeyDown={closeOnEscape}
    >
      {children(popupButton)}
      <div className="floating-toolbar-group">
        <button
          ref={setButton}
          type="button"
          className="floating-toolbar-button floating-toolbar-text-button"
          aria-expanded={positionOpen}
          aria-controls={positionOpen ? panelId : undefined}
          onClick={onToggle}
        >
          {t('editor:position')}
        </button>
      </div>
      {popup && (
        <div
          id={popupId}
          className="floating-toolbar-popup"
          role="group"
          aria-label={popupLabels[popup]}
        >
          {renderPopup(popup)}
        </div>
      )}
    </div>
  );
}

/**
 * A colour tool: `face` shows the colour; the colour input lies over it, invisible, so a click
 * on it opens the picker.
 */
export function ColorTool({
  label,
  color,
  face,
  onChange,
}: {
  label: string;
  color: string;
  face: ReactNode;
  onChange: (color: string) => void;
}) {
  return (
    <span className="floating-toolbar-button floating-toolbar-color" title={label}>
      {face}
      <input
        type="color"
        aria-label={label}
        value={color.slice(0, 7)}
        onChange={(event: ChangeEvent<HTMLInputElement>) => {
          onChange(event.target.value);
        }}
      />
    </span>
  );
}

/** A 20 px line icon, drawn in code (no icon set). */
export function ToolIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="floating-toolbar-icon"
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

/** Transparency ("Deckkraft") in percent, for a pop-up: 100 % is fully opaque. */
export function OpacityField({
  opacity,
  onChange,
}: {
  opacity: number;
  onChange: (patch: ElementPatch, merge: boolean) => void;
}) {
  const t = useT();
  return (
    <NumberField
      label={t('editor:fields.opacity')}
      value={Math.round(opacity * 100)}
      step={5}
      min={0}
      max={100}
      onCommit={(percent) => {
        if (percent >= 0 && percent <= 100) onChange({ opacity: percent / 100 }, true);
      }}
    />
  );
}

/** A square of light and dark checks, as transparency is often shown. */
export function OpacityIcon() {
  return (
    <ToolIcon>
      <rect x="3" y="3" width="14" height="14" rx="1.5" />
      <path d="M3 10h7V3M10 17v-7h7" fill="currentColor" stroke="none" opacity="0.45" />
    </ToolIcon>
  );
}

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

interface SideBlockProps {
  /** For its button's `aria-controls`. */
  id: string;
  title: string;
  /** The cross's accessible name. */
  closeLabel: string;
  /** The cross, or Escape: closes the block. */
  onClose: () => void;
  className: string;
  /** Takes the focus when it opens (default); not when it opened by itself for a selection. */
  takesFocus?: boolean;
  children: ReactNode;
}

/**
 * A block in the left column below the layers (on phones below the label; in the shop's popup on
 * phones, a sheet below the step: Editor.tsx, `dock`), opened by a button
 * and closed by its cross or Escape: "Position" and "Graphics" (decided by the project owner,
 * 2026-12-15 and 2026-12-16). Compact like the layers panel (editor.css, `.side-block`). It takes
 * the focus when it opens, as it is elsewhere on the page than its button. A click in it keeps
 * the selected element selected.
 */
export function SideBlock({
  id,
  title,
  closeLabel,
  onClose,
  className,
  takesFocus = true,
  children,
}: SideBlockProps) {
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const focusOnOpen = useRef(takesFocus);
  useEffect(() => {
    if (focusOnOpen.current) sectionRef.current?.focus();
  }, []);
  function closeOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== 'Escape') return;
    // Only the block closes, not the shop's popup around the editor.
    event.preventDefault();
    event.stopPropagation();
    onClose();
  }
  return (
    <section
      ref={sectionRef}
      id={id}
      tabIndex={-1}
      className={`editor-section side-block ${className}`}
      aria-labelledby={headingId}
      onKeyDown={closeOnEscape}
      data-keeps-selection
    >
      <div className="side-block-heading">
        <h2 id={headingId}>{title}</h2>
        <button
          type="button"
          className="side-block-close"
          aria-label={closeLabel}
          data-tooltip={closeLabel}
          onClick={onClose}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </div>
      {children}
    </section>
  );
}

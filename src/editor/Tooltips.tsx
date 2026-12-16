import { useEffect, useState, type RefObject } from 'react';

/** How long the mouse rests on a button before its name shows (ms). */
const HOVER_DELAY_MS = 300;
/** Space between a button and its tooltip (px). */
const GAP_PX = 6;

interface Tip {
  text: string;
  /** The tooltip's top centre, in the editor's own coordinates (px). */
  x: number;
  y: number;
}

/**
 * The editor's own tooltips (decided by the project owner, 2026-12-16): the browser's (`title`)
 * shows only after about a second of a still mouse, never on keyboard focus or on phones. Every
 * element in the editor with a `data-tooltip` gets a small dark label below it: after a short
 * rest of the mouse, or at once on keyboard focus. Moving away, a click, scrolling or Escape
 * hides it (WCAG 1.4.13). A tap on a touch screen shows none. The text repeats the button's
 * accessible name, so the tooltip itself is hidden from screen readers.
 *
 * `rootRef`: the editor's root, which must be positioned (`position: relative`).
 */
export function Tooltips({ rootRef }: { rootRef: RefObject<HTMLElement | null> }) {
  const [tip, setTip] = useState<Tip | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let timer: number | undefined;
    let current: HTMLElement | null = null;

    const targetOf = (event: Event): HTMLElement | null => {
      const target = event.target;
      return target instanceof Element ? target.closest<HTMLElement>('[data-tooltip]') : null;
    };
    const show = (element: HTMLElement) => {
      const text = element.dataset.tooltip;
      if (!text) return;
      const box = element.getBoundingClientRect();
      const rootBox = root.getBoundingClientRect();
      current = element;
      setTip({
        text,
        x: box.left + box.width / 2 - rootBox.left,
        y: box.bottom - rootBox.top + GAP_PX,
      });
    };
    const hide = () => {
      window.clearTimeout(timer);
      current = null;
      setTip(null);
    };

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const element = targetOf(event);
      if (!element || element === current) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        show(element);
      }, HOVER_DELAY_MS);
    };
    const onPointerOut = (event: PointerEvent) => {
      const element = targetOf(event);
      if (!element) return;
      const next = event.relatedTarget;
      if (next instanceof Node && element.contains(next)) return;
      hide();
    };
    const onFocusIn = (event: FocusEvent) => {
      const element = targetOf(event);
      // Only for keyboard focus: a click focuses the button too, and is no request for help.
      if (element?.matches(':focus-visible')) show(element);
      else hide();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      // Hides the tooltip; the key keeps doing what it does.
      if (event.key === 'Escape') hide();
    };

    root.addEventListener('pointerover', onPointerOver);
    root.addEventListener('pointerout', onPointerOut);
    root.addEventListener('pointerdown', hide);
    root.addEventListener('focusin', onFocusIn);
    root.addEventListener('focusout', hide);
    root.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', hide, true);
    return () => {
      window.clearTimeout(timer);
      root.removeEventListener('pointerover', onPointerOver);
      root.removeEventListener('pointerout', onPointerOut);
      root.removeEventListener('pointerdown', hide);
      root.removeEventListener('focusin', onFocusIn);
      root.removeEventListener('focusout', hide);
      root.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', hide, true);
    };
  }, [rootRef]);

  if (!tip) return null;
  return (
    <div className="editor-tooltip" aria-hidden="true" style={{ left: tip.x, top: tip.y }}>
      {tip.text}
    </div>
  );
}

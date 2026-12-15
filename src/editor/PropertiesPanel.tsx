import { useEffect, useId, useRef, type KeyboardEvent, type Ref } from 'react';
import { useT } from '../i18n/I18nContext';
import type { DesignElement, TextElement } from '../model/schema';
import { NumberField } from './NumberField';
import type { ElementPatch, LayerDirection } from './operations';

interface PropertiesPanelProps {
  /** For the "Position" button's `aria-controls`. */
  id: string;
  element: DesignElement;
  /** `merge`: typing into a field becomes one undo step. */
  onChange: (patch: ElementPatch, merge: boolean) => void;
  onReorder: (direction: LayerDirection) => void;
  textFieldRef: Ref<HTMLTextAreaElement>;
  /** At most this many characters per text (a collar template's texts). */
  maxTextLength?: number | undefined;
  /** The cross, or Escape: closes the panel. */
  onClose: () => void;
}

/**
 * The selected element's text, place, size, rotation and layer order, compact, below the layers
 * (on phones below the label). Shown only after the toolbar's "Position" button (decided by the
 * project owner, 2026-12-15, after Canva's); the cross or Escape closes it. It takes the focus
 * when it opens, as it is elsewhere on the page than the toolbar.
 */
export function PropertiesPanel({
  id,
  onClose,
  element,
  maxTextLength,
  onChange,
  onReorder,
  textFieldRef,
}: PropertiesPanelProps) {
  const t = useT();
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => {
    sectionRef.current?.focus();
  }, []);
  function closeOnEscape(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== 'Escape') return;
    // Only the panel closes, not the shop's popup around the editor.
    event.preventDefault();
    event.stopPropagation();
    onClose();
  }
  return (
    <section
      ref={sectionRef}
      id={id}
      tabIndex={-1}
      className="editor-section properties-panel"
      aria-labelledby={headingId}
      onKeyDown={closeOnEscape}
      data-keeps-selection
    >
      <div className="properties-heading">
        <h2 id={headingId}>{t('editor:properties')}</h2>
        <button
          type="button"
          className="properties-close"
          aria-label={t('editor:closeProperties')}
          title={t('editor:closeProperties')}
          onClick={onClose}
        >
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </div>
      {
        // Re-mount per element so drafts never leak from one element to another.
        <div key={element.id} className="editor-fields">
          {element.type === 'text' && (
            <TextFields
              element={element}
              onChange={onChange}
              textFieldRef={textFieldRef}
              maxLength={maxTextLength}
            />
          )}
          <div className="editor-grid">
            <NumberField
              label={t('editor:fields.x')}
              value={element.x}
              step={0.5}
              onCommit={(x) => {
                onChange({ x }, true);
              }}
            />
            <NumberField
              label={t('editor:fields.y')}
              value={element.y}
              step={0.5}
              onCommit={(y) => {
                onChange({ y }, true);
              }}
            />
            <NumberField
              label={t('editor:fields.width')}
              value={element.width}
              step={0.5}
              min={1}
              onCommit={(width) => {
                onChange({ width }, true);
              }}
            />
            <NumberField
              label={t('editor:fields.height')}
              value={element.height}
              step={0.5}
              min={1}
              onCommit={(height) => {
                onChange({ height }, true);
              }}
            />
            <NumberField
              label={t('editor:fields.rotation')}
              value={element.rotation}
              step={1}
              onCommit={(rotation) => {
                onChange({ rotation }, true);
              }}
            />
          </div>
          <fieldset className="editor-order">
            <legend>{t('editor:order.title')}</legend>
            {(['front', 'forward', 'backward', 'back'] as const).map((direction) => (
              <button
                key={direction}
                type="button"
                aria-label={t(`editor:order.${direction}`)}
                title={t(`editor:order.${direction}`)}
                onClick={() => {
                  onReorder(direction);
                }}
              >
                <OrderIcon direction={direction} />
              </button>
            ))}
          </fieldset>
        </div>
      }
    </section>
  );
}

/** The text itself; its styles are in the text toolbar over the label (TextToolbar.tsx). */
function TextFields({
  element,
  onChange,
  textFieldRef,
  maxLength,
}: {
  maxLength?: number | undefined;
  element: TextElement;
  onChange: PropertiesPanelProps['onChange'];
  textFieldRef: Ref<HTMLTextAreaElement>;
}) {
  const t = useT();
  const textId = useId();
  return (
    <div className="editor-field">
      <label htmlFor={textId}>{t('editor:fields.text')}</label>
      {/* A controlled textarea: the text is always plain text, never HTML. */}
      <textarea
        id={textId}
        ref={textFieldRef}
        rows={3}
        maxLength={maxLength}
        value={element.text}
        onChange={(event) => {
          onChange({ text: event.target.value }, true);
        }}
      />
    </div>
  );
}

/** Arrows for the layer order: one up or down, or up or down to a bar (to the front, to the back). */
function OrderIcon({ direction }: { direction: LayerDirection }) {
  const up = direction === 'front' || direction === 'forward';
  const toEnd = direction === 'front' || direction === 'back';
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="properties-order-icon">
      <g transform={up ? undefined : 'rotate(180 10 10)'}>
        <path d="M10 16V6M6 10l4-4 4 4" />
        {toEnd && <path d="M5 3h10" />}
      </g>
    </svg>
  );
}

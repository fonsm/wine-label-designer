import { useId, type Ref } from 'react';
import { useT } from '../i18n/I18nContext';
import type { DesignElement, TextElement } from '../model/schema';
import { NumberField } from './NumberField';
import type { ElementPatch, LayerDirection } from './operations';

interface PropertiesPanelProps {
  element: DesignElement | null;
  /** `merge`: typing into a field becomes one undo step. */
  onChange: (patch: ElementPatch, merge: boolean) => void;
  onReorder: (direction: LayerDirection) => void;
  textFieldRef: Ref<HTMLTextAreaElement>;
  /** At most this many characters per text (a collar template's texts). */
  maxTextLength?: number | undefined;
}

export function PropertiesPanel({
  element,
  maxTextLength,
  onChange,
  onReorder,
  textFieldRef,
}: PropertiesPanelProps) {
  const t = useT();
  const headingId = useId();
  return (
    <section className="editor-section" aria-labelledby={headingId} data-keeps-selection>
      <h2 id={headingId}>{t('editor:properties')}</h2>
      {!element ? (
        <p className="editor-hint">{t('editor:noSelection')}</p>
      ) : (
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
                onClick={() => {
                  onReorder(direction);
                }}
              >
                {t(`editor:order.${direction}`)}
              </button>
            ))}
          </fieldset>
        </div>
      )}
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

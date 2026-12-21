// "Back of the bottle" / „Rückseite": the full cover's panel colour, the only thing of the panel
// the shopper chooses (docs/specs/full-cover-label.md, decision 7): the design's own colours as
// swatches, plus any colour.
import { forwardRef, useId } from 'react';
import { useT } from '../i18n/I18nContext';
import type { Design } from '../model/schema';
import { designColors } from './design';

export const BackOfBottle = forwardRef<
  HTMLElement,
  { design: Design; onColor: (color: string, merge: boolean) => void }
>(function BackOfBottle({ design, onColor }, ref) {
  const t = useT();
  const headingId = useId();
  const hintId = useId();
  const anyId = useId();
  const color = design.fullCover?.panelColor ?? '#ffffff';
  const swatches = designColors(design);
  return (
    <section
      ref={ref}
      tabIndex={-1}
      className="editor-section full-cover-back"
      aria-labelledby={headingId}
      aria-describedby={hintId}
    >
      <h2 id={headingId}>{t('export:fullCover.back')}</h2>
      <p id={hintId} className="editor-hint">
        {t('export:fullCover.backHint')}
      </p>
      {swatches.length > 0 && (
        <div
          className="full-cover-swatches"
          role="group"
          aria-label={t('export:fullCover.swatches')}
        >
          {swatches.map((each) => (
            <button
              key={each}
              type="button"
              className="full-cover-swatch"
              aria-label={t('export:fullCover.swatch', { color: each })}
              aria-pressed={each === color}
              style={{ background: each }}
              onClick={() => {
                onColor(each, false);
              }}
            />
          ))}
        </div>
      )}
      <div className="full-cover-any">
        <label htmlFor={anyId}>{t('export:fullCover.anyColor')}</label>
        <input
          id={anyId}
          type="color"
          value={color}
          onChange={(event) => {
            onColor(event.target.value, true);
          }}
        />
      </div>
    </section>
  );
});

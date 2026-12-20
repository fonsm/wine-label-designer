import { useId, useRef } from 'react';
import { SideBlock } from '../editor/SideBlock';
import { useLiveThumbnail } from './liveThumbnail';
import { useT } from '../i18n/I18nContext';
import type { Design } from '../model/schema';
import { BottleSilhouette } from './BottleSilhouette';
import { activeBottles, activeTemplates, type Template } from './catalog';
import './gallery.css';
import { thumbnailUrl } from './thumbnails';
import { useSeen } from './useSeen';

interface GalleryPanelProps {
  /** For the editor's "Templates" button's `aria-controls`. */
  id: string;
  /** The cross, or Escape: closes the block. */
  onClose: () => void;
  design: Design;
  onApplyTemplate: (templateId: string) => void;
  /** Without it, no bottle choice: embedded in a shop, the product sets the bottle. */
  onPickBottle?: (bottleId: string) => void;
}

/**
 * The templates (and, where the bottle is not fixed, the bottles): a block in the editor's left
 * column, opened by its "Templates" button (decided by the project owner, 2026-12-16; SideBlock).
 */
export function GalleryPanel({
  id,
  onClose,
  design,
  onApplyTemplate,
  onPickBottle,
}: GalleryPanelProps) {
  const t = useT();
  const hintId = useId();
  return (
    <SideBlock
      id={id}
      title={t(onPickBottle ? 'templates:title' : 'templates:titleTemplatesOnly')}
      closeLabel={t(onPickBottle ? 'templates:close' : 'templates:closeTemplatesOnly')}
      onClose={onClose}
      className="gallery"
    >
      <div className="gallery-group" role="group" aria-label={t('templates:templates')}>
        {activeTemplates().map((template) => (
          <button
            key={template.id}
            type="button"
            className="gallery-item"
            aria-pressed={design.templateId === template.id}
            aria-describedby={hintId}
            onClick={() => {
              onApplyTemplate(template.id);
            }}
          >
            <TemplateThumbnail template={template} />
            {/* A shop's template carries its own name (plain text from the shop). */}
            <span>{template.name ?? t(`templates:templateNames.${template.id}`)}</span>
          </button>
        ))}
      </div>
      <p id={hintId} className="editor-hint">
        {t('templates:replaceHint')}
      </p>
      {onPickBottle && (
        <div className="gallery-group" role="group" aria-label={t('templates:bottles')}>
          {activeBottles().map((bottle) => (
            <button
              key={bottle.id}
              type="button"
              className="gallery-item"
              aria-pressed={design.bottleId === bottle.id}
              onClick={() => {
                onPickBottle(bottle.id);
              }}
            >
              <span className="gallery-picture">
                <BottleSilhouette bottle={bottle} />
              </span>
              <span>{bottle.name ?? t(`templates:bottleNames.${bottle.id}`)}</span>
            </button>
          ))}
        </div>
      )}
    </SideBlock>
  );
}

/**
 * The template's picture: pre-rendered for the built-in ones, drawn live for a shop's (they carry
 * their own name; their id may be a built-in one's, the design is the shop's own). Decorative:
 * the button has the name. Drawn only once it comes into view: a bottle may have 250 templates.
 */
export function TemplateThumbnail({ template }: { template: Template }) {
  const { design } = template;
  const prerendered = template.name === undefined ? thumbnailUrl(template.id) : null;
  const place = useRef<HTMLSpanElement>(null);
  const seen = useSeen(place);
  const live = useLiveThumbnail(design, prerendered === null && seen);
  const src = prerendered ?? live;
  const { widthMm, heightMm } = design.labelSize;
  return (
    <span
      ref={place}
      className="gallery-picture gallery-label"
      style={{ aspectRatio: `${String(widthMm)} / ${String(heightMm)}` }}
    >
      {src && <img src={src} alt="" />}
    </span>
  );
}

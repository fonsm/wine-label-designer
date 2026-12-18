import { useT } from '../i18n/I18nContext';
import type { Design } from '../model/schema';

/**
 * Says that a photo spot still has no photo (docs/specs/editor.md, "Photo spots"): on screen it
 * shows a figure, in print it stays empty. The label can be saved or downloaded all the same.
 */
export function EmptySpotNotice({ design }: { design: Design }) {
  const t = useT();
  const empty = design.elements.some(
    (element) => element.type === 'image' && element.assetId === null,
  );
  if (!empty) return null;
  return (
    <p role="note" className="export-instructions">
      <strong>{t('export:emptyPhotoSpot')}</strong>
    </p>
  );
}

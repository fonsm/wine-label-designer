// Fitting the shopper's photo into the collar's seal, like a profile picture (the owner's decision
// of 2026-12-07): the shared cropper (src/upload/PhotoCrop.tsx) with a round cut-out.
import { useT } from '../i18n/I18nContext';
import type { CropView } from '../upload/crop';
import { PhotoCrop, type CropSource } from '../upload/PhotoCrop';
import type { CleanImage } from '../upload/types';

/** The window's square in CSS pixels, and the circle in it (the rest shows the photo dimmed). */
const WINDOW_PX = 260;
const CIRCLE_PX = { width: 200, height: 200 };

interface SealPhotoCropProps {
  source: CropSource;
  /** Where to start (the last view of this photo, or the start). */
  view: CropView;
  /** The circle's size in print, for the cut picture's resolution. */
  diameterMm: number;
  onApply: (image: CleanImage, view: CropView) => void;
  onCancel: () => void;
}

export function SealPhotoCrop({ diameterMm, ...props }: SealPhotoCropProps) {
  const t = useT();
  return (
    <PhotoCrop
      {...props}
      title={t('editor:collar.cropTitle')}
      help={t('editor:collar.cropHelp')}
      canvasLabel={t('editor:collar.cropCanvas')}
      frameMm={diameterMm}
      windowPx={WINDOW_PX}
      insidePx={CIRCLE_PX}
    />
  );
}

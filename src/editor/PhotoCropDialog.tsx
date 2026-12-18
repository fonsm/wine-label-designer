// The part of a photo to use in a photo spot (decided by the project owner, 2026-12-18): after the
// file is chosen, and behind "Adjust photo", the seal's cropper (src/upload/PhotoCrop.tsx) in a
// window of its own over the editor, with the spot's shape as its cut-out. The editor's blocks are
// too narrow for it (170 px beside the label, a low sheet on phones).
import { useLayoutEffect, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import type { ImageElement } from '../model/schema';
import { INITIAL_CROP, type CropView } from '../upload/crop';
import { PhotoCrop, type CropSource } from '../upload/PhotoCrop';
import type { CleanImage } from '../upload/types';

const MAX_WINDOW_PX = 360;
/** Around the photo's window: the dialog's own edges, on small screens. */
const DIALOG_EDGES_PX = 72;
/** The photo shows this far around the cut-out, on both sides together. */
const AROUND_PX = 60;
/** The cut-out's height, as a share of the screen's, so that the controls stay in view. */
const MAX_HEIGHT_SHARE = 0.4;

interface PhotoCropDialogProps {
  source: CropSource;
  /** Where to start: the last view of this photo, or the start. */
  view?: CropView | undefined;
  /** The photo (spot) to fill: its size and outline. */
  element: ImageElement;
  onApply: (image: CleanImage, view: CropView) => void;
  onCancel: () => void;
}

export function PhotoCropDialog({
  source,
  view = INITIAL_CROP,
  element,
  onApply,
  onCancel,
}: PhotoCropDialogProps) {
  const t = useT();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [windowPx] = useState(() => Math.min(MAX_WINDOW_PX, window.innerWidth - DIALOG_EDGES_PX));
  const [insidePx] = useState(() => ({
    width: windowPx - AROUND_PX,
    height: Math.min(MAX_WINDOW_PX, window.innerHeight * MAX_HEIGHT_SHARE),
  }));
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    // Closed before it goes: the browser gives the focus back to where it was.
    return () => {
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={dialogRef}
      className="photo-crop-dialog"
      aria-label={t('editor:photoCrop.title')}
      data-keeps-selection
      // Its keys are its own: not the editor's shortcuts, nor Escape of a popup around the app.
      onKeyDown={(event) => {
        event.stopPropagation();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <PhotoCrop
        source={source}
        view={view}
        title={t('editor:photoCrop.title')}
        help={t('editor:photoCrop.help')}
        canvasLabel={t('editor:photoCrop.canvas')}
        frameMm={{ width: element.width, height: element.height }}
        clip={element.style.clip}
        windowPx={windowPx}
        insidePx={insidePx}
        takesFocus
        onApply={onApply}
        onCancel={onCancel}
      />
    </dialog>
  );
}

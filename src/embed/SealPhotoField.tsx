// The shopper's photo in the collar's seal, in the shop popup's last step (when the chosen
// collar template has a photo spot): the upload with all its checks, then fitting the photo into
// the seal like a profile picture (SealPhotoCrop), "Adjust photo" and "Remove photo".
import { lazy, Suspense, useEffect, useState } from 'react';
import type { EditorDispatch } from '../editor/useEditorState';
import { blobToDataUrl, newId } from '../editor/ids';
import { useT } from '../i18n/I18nContext';
import { INITIAL_CROP, type CropView } from '../upload/crop';
import { UploadField } from '../upload/UploadField';
import type { CleanImage } from '../upload/types';
import type { CropSource } from '../upload/PhotoCrop';

// The cropper is its own file: fetched as soon as a seal offers a photo, not with the designer.
const loadSealPhotoCrop = () => import('./SealPhotoCrop');
const SealPhotoCrop = lazy(() =>
  loadSealPhotoCrop().then((module) => ({ default: module.SealPhotoCrop })),
);

interface SealPhotoFieldProps {
  /** The photo's circle in print, inside its frame (sealPhotoDiameterMm). */
  diameterMm: number;
  /** The seal photo now in the design (its asset id), if there is one... */
  photoId: string | undefined;
  /** ...and its data URL, to adjust it again. */
  photoUrl: string | null;
  dispatch: EditorDispatch;
}

export function SealPhotoField({ diameterMm, photoId, photoUrl, dispatch }: SealPhotoFieldProps) {
  const t = useT();
  useEffect(() => {
    // Offline, for example: tried again when the cropper is shown.
    loadSealPhotoCrop().catch(() => undefined);
  }, []);
  // After "Remove photo", the upload field starts afresh (no old file name or preview).
  const [uploads, setUploads] = useState(0);
  // The photo being fitted into the seal, and where its window starts.
  const [cropping, setCropping] = useState<{ source: CropSource; view: CropView } | null>(null);
  // The uploaded photo behind the seal photo now in the design (while the popup is open), so
  // "Adjust photo" starts again from all of it, not from the cut picture.
  const [uploaded, setUploaded] = useState<{
    source: CropSource;
    view: CropView;
    assetId: string;
  } | null>(null);

  async function startCropping(image: CleanImage) {
    const dataUrl = await blobToDataUrl(image.blob);
    setCropping({ source: { dataUrl, type: image.type }, view: INITIAL_CROP });
  }

  async function applyCrop(image: CleanImage, view: CropView) {
    if (!cropping) return;
    const assetId = newId();
    const dataUrl = await blobToDataUrl(image.blob);
    dispatch({ type: 'setSealPhoto', photo: { assetId, dataUrl } });
    setUploaded({ source: cropping.source, view, assetId });
    setCropping(null);
  }

  function adjust() {
    if (uploaded && uploaded.assetId === photoId) {
      setCropping({ source: uploaded.source, view: uploaded.view });
    } else if (photoUrl) {
      // A photo from a saved design: only the cut picture is there.
      const type = photoUrl.startsWith('data:image/jpeg') ? 'image/jpeg' : 'image/png';
      setCropping({ source: { dataUrl: photoUrl, type }, view: INITIAL_CROP });
    }
  }

  return (
    <div className="collar-seal-photo">
      <UploadField
        key={uploads}
        label={t('editor:collar.sealPhoto')}
        target="seal"
        // The photo's printed size (inside its frame), for the low-resolution warning.
        labelSize={{ widthMm: diameterMm, heightMm: diameterMm }}
        onImage={(image) => void startCropping(image)}
      />
      <p className="editor-hint">{t('editor:collar.sealPhotoHint')}</p>
      {cropping && (
        <Suspense fallback={null}>
          <SealPhotoCrop
            source={cropping.source}
            view={cropping.view}
            // The photo's circle in print, inside its frame.
            diameterMm={diameterMm}
            onApply={(image, view) => void applyCrop(image, view)}
            onCancel={() => {
              setCropping(null);
              // Nothing used: the upload field starts afresh.
              if (!photoId) setUploads((count) => count + 1);
            }}
          />
        </Suspense>
      )}
      {photoId && !cropping && (
        <div className="photo-crop-buttons">
          <button type="button" onClick={adjust}>
            {t('editor:collar.adjustSealPhoto')}
          </button>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'setSealPhoto', photo: null });
              setUploaded(null);
              setUploads((count) => count + 1);
            }}
          >
            {t('editor:collar.removeSealPhoto')}
          </button>
        </div>
      )}
    </div>
  );
}

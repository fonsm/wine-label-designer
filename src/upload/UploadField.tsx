import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { useT } from '../i18n/I18nContext';
import type { LabelSize } from '../print/geometry';
import { formatIssue, type UploadTarget } from './format';
import { MAX_FILE_SIZE_MB } from './limits';
import { processUpload } from './process';
import {
  ACCEPTED_IMAGE_TYPES,
  type CleanImage,
  type UploadError,
  type UploadWarning,
} from './types';

type State =
  | { kind: 'idle' }
  | { kind: 'busy'; fileName: string }
  | { kind: 'error'; fileName: string; error: UploadError }
  | {
      kind: 'done';
      fileName: string;
      image: CleanImage;
      previewUrl: string;
      warnings: UploadWarning[];
    };

interface UploadFieldProps {
  /** Called with the cleaned, metadata-free image. */
  onImage?: (image: CleanImage) => void;
  /** The design's label size, for the low-resolution warning. */
  labelSize?: LabelSize;
  /** The field's own label (default: the label photo's). */
  label?: string | undefined;
  /** Where the image goes, for the wording of the low-resolution warning. */
  target?: UploadTarget;
  /**
   * Asked after every render: true once when the device's file window should open by itself (a
   * click on a photo spot). Browsers allow it only shortly after the click; "Choose a photo"
   * stays for all other cases.
   */
  takeOpenRequest?: () => boolean;
}

export function UploadField({
  onImage,
  labelSize,
  label,
  target = 'label',
  takeOpenRequest,
}: UploadFieldProps) {
  const t = useT();
  const inputId = useId();
  const hintId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: 'idle' });
  const latestRequest = useRef(0);

  const previewUrl = state.kind === 'done' ? state.previewUrl : null;
  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  useEffect(() => {
    if (takeOpenRequest?.()) inputRef.current?.click();
  });

  async function handleFile(file: File) {
    const request = ++latestRequest.current;
    setState({ kind: 'busy', fileName: file.name });
    const result = await processUpload(file, undefined, labelSize);
    if (request !== latestRequest.current) return; // a newer file was chosen meanwhile

    if (!result.ok) {
      setState({ kind: 'error', fileName: file.name, error: result.error });
      return;
    }
    setState({
      kind: 'done',
      fileName: file.name,
      image: result.image,
      previewUrl: URL.createObjectURL(result.image.blob),
      warnings: result.warnings,
    });
    onImage?.(result.image);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // The same file can be chosen again (after "Cancel" in the cropper).
    if (file) void handleFile(file).finally(() => (event.target.value = ''));
  }

  return (
    <section className="upload">
      <label htmlFor={inputId}>{label ?? t('upload:label')}</label>
      {/* The browser's own file field shows its text in the browser's language ("Choose file"),
          not the page's: it stays hidden, and a button of the app's own opens it. */}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        hidden
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        aria-describedby={hintId}
        onChange={handleChange}
      />
      <button
        type="button"
        className="upload-choose"
        aria-describedby={hintId}
        onClick={() => {
          inputRef.current?.click();
        }}
      >
        {t('upload:choose')}
      </button>
      <p id={hintId}>{t('upload:hint', { maxMegabytes: MAX_FILE_SIZE_MB })}</p>

      {state.kind === 'busy' && (
        <UploadStatus kind="info" message={t('upload:processing', { fileName: state.fileName })} />
      )}
      {state.kind === 'error' && (
        <UploadStatus kind="error" message={formatIssue(t, state.error, state.fileName, target)} />
      )}
      {state.kind === 'done' && (
        <>
          <UploadStatus
            kind="info"
            message={t('upload:accepted', {
              fileName: state.fileName,
              width: state.image.width,
              height: state.image.height,
            })}
            details={state.warnings.map((warning) =>
              formatIssue(t, warning, state.fileName, target),
            )}
          />
          <img
            data-testid="upload-preview"
            src={state.previewUrl}
            alt={t('upload:previewAlt')}
            className="upload-preview"
          />
        </>
      )}
    </section>
  );
}

interface UploadStatusProps {
  kind: 'info' | 'error';
  message: string;
  details?: string[];
}

/** Shows a message as plain text. Messages contain the user's file name, so never render them as HTML. */
export function UploadStatus({ kind, message, details = [] }: UploadStatusProps) {
  return (
    <div role={kind === 'error' ? 'alert' : 'status'}>
      {message}
      {details.map((detail) => (
        <p key={detail}>{detail}</p>
      ))}
    </div>
  );
}

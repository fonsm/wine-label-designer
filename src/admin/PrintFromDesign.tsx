// "Print an order again" (src/admin/print.ts): the shop owner chooses an
// order's design file; it is read and checked here like "Open design" (format, version, photos by
// their content), and the print PDF is made from it in the browser, with the bottle the page finds
// for it or the one the shop owner chooses. Nothing is uploaded or stored.
import { useId, useRef, useState, type ChangeEvent } from 'react';
import { ORDER_PDF_OPTIONS } from '../embed/SaveLabelPanel';
import { useT } from '../i18n/I18nContext';
import { formatDesignFileError } from '../model/format';
import type { Design } from '../model/schema';
import { readDesignFile, type DesignFileError } from '../model/serialize';
import { saveFile } from '../util/download';
import type { AdminBottle } from './api';
import { DownloadIcon, WithIcon } from './icons';
import { bottleForDesign, printBottle, printFileName, printWarnings } from './print';

/** pdf-lib and the export code are loaded on the first use only. */
const loadExport = () => import('../export/exportPdf');

type Chosen =
  | { kind: 'none' }
  | { kind: 'error'; fileName: string; error: DesignFileError }
  | { kind: 'ready'; fileName: string; design: Design };

export function PrintFromDesign({ bottles }: { bottles: readonly AdminBottle[] }) {
  const t = useT();
  const headingId = useId();
  const inputId = useId();
  const bottleId = useId();
  /** The bottle the PDF is made with: found by the page, or chosen. */
  const [bottle, setBottle] = useState<AdminBottle | undefined>();
  const [chosen, setChosen] = useState<Chosen>({ kind: 'none' });
  const [status, setStatus] = useState<'idle' | 'working' | 'failed'>('idle');
  const latestRequest = useRef(0);

  async function choose(file: File) {
    const request = ++latestRequest.current;
    const result = await readDesignFile(file);
    if (request !== latestRequest.current) return;
    setStatus('idle');
    if (result.ok) setBottle(bottleForDesign(result.design, bottles));
    setChosen(
      result.ok
        ? { kind: 'ready', fileName: file.name, design: result.design }
        : { kind: 'error', fileName: file.name, error: result.error },
    );
  }

  function onChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Reset so choosing the same file again triggers another change event.
    event.target.value = '';
    if (file) void choose(file);
  }

  async function print(design: Design, fileName: string) {
    if (status === 'working' || !bottle) return;
    setStatus('working');
    try {
      const { createLabelPdf } = await loadExport();
      const pdf = await createLabelPdf(
        design,
        ORDER_PDF_OPTIONS,
        t('export:labelTitle'),
        printBottle(bottle),
      );
      saveFile(
        new Blob([pdf.bytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }),
        printFileName(fileName),
      );
      setStatus('idle');
    } catch {
      setStatus('failed');
    }
  }

  return (
    <section className="admin-print" aria-labelledby={headingId}>
      <h3 id={headingId}>{t('admin:printTitle')}</h3>
      <p className="editor-hint">{t('admin:printHint')}</p>
      <label htmlFor={inputId}>{t('admin:printChoose')}</label>
      <input id={inputId} type="file" accept=".json,application/json" onChange={onChange} />
      {/* Messages contain the file name: rendered as text only, never as HTML. */}
      {chosen.kind === 'error' && (
        <p role="alert">{formatDesignFileError(t, chosen.error, chosen.fileName)}</p>
      )}
      {chosen.kind === 'ready' && bottle && (
        <>
          <p role="status">
            {t('admin:printReady', {
              id: chosen.design.designId ?? t('admin:printNoId'),
              template: chosen.design.templateId,
            })}
          </p>
          <div className="editor-field">
            <label htmlFor={bottleId}>{t('admin:printBottle')}</label>
            <select
              id={bottleId}
              value={bottle.id}
              onChange={(event) => {
                setBottle(bottles.find((each) => each.id === event.target.value));
              }}
            >
              {bottles.map((each) => (
                <option key={each.id} value={each.id}>
                  {each.name}
                </option>
              ))}
            </select>
          </div>
          {printWarnings(chosen.design, bottle).map((warning) => (
            <p key={warning.kind} className="admin-warning">
              {warning.kind === 'otherBottle'
                ? t('admin:printOtherBottle', { bottle: warning.bottleId })
                : t('admin:printOtherSize', {
                    width: String(warning.widthMm),
                    height: String(warning.heightMm),
                  })}
            </p>
          ))}
          <button
            type="button"
            aria-disabled={status === 'working'}
            onClick={() => void print(chosen.design, chosen.fileName)}
          >
            <WithIcon icon={<DownloadIcon />}>{t('admin:printDownload')}</WithIcon>
          </button>
          {status === 'working' && <p role="status">{t('admin:printWorking')}</p>}
          {status === 'failed' && <p role="alert">{t('admin:printFailed')}</p>}
        </>
      )}
    </section>
  );
}

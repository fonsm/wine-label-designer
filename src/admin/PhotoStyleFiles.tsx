// "Photo styles" in the admin's "Settings" tab (src/admin/styleFiles.ts; AGENTS.md, "Photo styles",
// point 1): whether the style files are in the shop's Files, and "Install" for the missing ones.
import { useEffect, useId, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { appStyleSources } from '../styles/appSources';
import { UploadIcon, WithIcon } from './icons';
import { errorText } from './errorText';
import {
  installStyleFiles,
  listInstalledStyleFiles,
  STYLE_FILE_IDS,
  type InstalledStyleFiles,
  type StyleFileId,
} from './styleFiles';

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; installed: InstalledStyleFiles }
  | { kind: 'failed'; details: string };

type Step =
  { kind: 'idle' } | { kind: 'working' } | { kind: 'done' } | { kind: 'error'; details: string };

async function check(): Promise<State> {
  try {
    return { kind: 'ready', installed: await listInstalledStyleFiles() };
  } catch (error) {
    return { kind: 'failed', details: errorText(error) };
  }
}

const LABELS = {
  runtime: 'admin:stylesRuntime',
  udnie: 'editor:style.udnie',
  sketch: 'editor:style.sketch',
  ink: 'editor:style.ink',
} as const satisfies Record<StyleFileId, string>;

export function PhotoStyleFiles() {
  const t = useT();
  const headingId = useId();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [step, setStep] = useState<Step>({ kind: 'idle' });

  useEffect(() => {
    let active = true;
    void check().then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, []);

  async function install() {
    setStep({ kind: 'working' });
    try {
      await installStyleFiles(appStyleSources);
      setStep({ kind: 'done' });
    } catch (error) {
      setStep({ kind: 'error', details: errorText(error) });
    }
    setState(await check());
  }

  const missing = state.kind === 'ready' && STYLE_FILE_IDS.some((id) => !state.installed[id]);

  let status = '';
  if (state.kind === 'loading') status = t('admin:stylesLoading');
  else if (step.kind === 'working') status = t('admin:stylesInstalling');
  else if (step.kind === 'done') status = t('admin:stylesDone');

  return (
    <section className="admin-styles" aria-labelledby={headingId}>
      <h3 id={headingId}>{t('admin:stylesTitle')}</h3>
      <p>{t('admin:stylesIntro')}</p>
      {state.kind === 'ready' && (
        <ul>
          {STYLE_FILE_IDS.map((id) => (
            <li key={id}>
              {t(LABELS[id])}:{' '}
              {state.installed[id] ? t('admin:stylesInstalled') : t('admin:stylesMissing')}
            </li>
          ))}
        </ul>
      )}
      <p role="status">{status}</p>
      {/* Shopify's message is plain text. */}
      {state.kind === 'failed' && (
        <p role="alert" className="admin-error">
          {t('admin:stylesFailed', { details: state.details })}
        </p>
      )}
      {step.kind === 'error' && (
        <p role="alert" className="admin-error">
          {t('admin:stylesInstallFailed', { details: step.details })}
        </p>
      )}
      {missing && (
        <button type="button" disabled={step.kind === 'working'} onClick={() => void install()}>
          <WithIcon icon={<UploadIcon />}>{t('admin:stylesInstall')}</WithIcon>
        </button>
      )}
    </section>
  );
}

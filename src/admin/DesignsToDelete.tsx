// "Designs to delete" in the admin's "Orders" tab (src/admin/deletion.ts; AGENTS.md, "My label
// designs", point 3): the design files the Flow workflows listed, deleted permanently after the
// shop owner confirms. Files not found stay listed until the shop owner takes them off.
import { useEffect, useId, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { deleteListedDesigns, dropFromDeletionList, readDeletionList } from './api';
import type { DeletionEntry } from './deletion';
import { DeleteIcon, WithIcon } from './icons';
import { errorText } from './errorText';

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; entries: DeletionEntry[] }
  | { kind: 'failed'; details: string };

type Step =
  | { kind: 'idle' }
  | { kind: 'asking' }
  | { kind: 'working' }
  | { kind: 'done'; deleted: number; notFound: string[] }
  | { kind: 'error'; details: string };

async function fetchList(): Promise<State> {
  try {
    return { kind: 'ready', entries: (await readDeletionList()).entries };
  } catch (error) {
    return { kind: 'failed', details: errorText(error) };
  }
}

export function DesignsToDelete() {
  const t = useT();
  const headingId = useId();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [step, setStep] = useState<Step>({ kind: 'idle' });

  useEffect(() => {
    let active = true;
    void fetchList().then((next) => {
      if (active) setState(next);
    });
    return () => {
      active = false;
    };
  }, []);

  async function load() {
    setState(await fetchList());
  }

  async function deleteAll() {
    setStep({ kind: 'working' });
    try {
      const result = await deleteListedDesigns();
      setStep({ kind: 'done', deleted: result.deleted.length, notFound: result.notFound });
    } catch (error) {
      setStep({ kind: 'error', details: errorText(error) });
    }
    await load();
  }

  async function drop(names: string[]) {
    setStep({ kind: 'working' });
    try {
      await dropFromDeletionList(names);
      setStep({ kind: 'idle' });
    } catch (error) {
      setStep({ kind: 'error', details: errorText(error) });
    }
    await load();
  }

  const entries = state.kind === 'ready' ? state.entries : [];
  const count = entries.length;
  const notFound =
    step.kind === 'done'
      ? step.notFound.filter((name) => entries.some((e) => e.file === name))
      : [];

  return (
    <section className="admin-deletion" aria-labelledby={headingId}>
      <h3 id={headingId}>{t('admin:deletionTitle')}</h3>
      <p>{t('admin:deletionIntro')}</p>
      {state.kind === 'loading' && <p role="status">{t('admin:deletionLoading')}</p>}
      {step.kind === 'done' && (
        <p role="status">{t('admin:deletionDone', { count: step.deleted })}</p>
      )}
      {/* Shopify's message is plain text. */}
      {state.kind === 'failed' && (
        <p role="alert" className="admin-error">
          {t('admin:deletionFailed', { details: state.details })}
        </p>
      )}
      {state.kind === 'ready' && count === 0 && <p>{t('admin:deletionNone')}</p>}
      {count > 0 && (
        <table aria-labelledby={headingId}>
          <thead>
            <tr>
              <th scope="col">{t('admin:deletionFile')}</th>
              <th scope="col">{t('admin:deletionReason')}</th>
              <th scope="col">{t('admin:deletionDate')}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.file}>
                <th scope="row">
                  <code>{entry.file}</code>
                </th>
                <td>
                  {entry.reason === 'removed'
                    ? t('admin:deletionRemoved')
                    : t('admin:deletionOlder')}
                </td>
                <td>{entry.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {step.kind === 'working' && <p role="status">{t('admin:deletionWorking')}</p>}
      {step.kind === 'error' && (
        <p role="alert" className="admin-error">
          {t('admin:deletionError', { details: step.details })}
        </p>
      )}
      {notFound.length > 0 && (
        <div role="alert" className="admin-error">
          <p>{t('admin:deletionNotFound', { names: notFound.join(', ') })}</p>
          <button
            type="button"
            onClick={() => {
              void drop(notFound);
            }}
          >
            {t('admin:deletionDrop', { count: notFound.length })}
          </button>
        </div>
      )}
      {count > 0 && step.kind !== 'asking' && step.kind !== 'working' && notFound.length === 0 && (
        <button
          type="button"
          onClick={() => {
            setStep({ kind: 'asking' });
          }}
        >
          <WithIcon icon={<DeleteIcon />}>{t('admin:deletionDelete', { count })}</WithIcon>
        </button>
      )}
      {step.kind === 'asking' && (
        <div className="admin-confirm">
          <p>{t('admin:deletionAsk', { count })}</p>
          <button
            type="button"
            onClick={() => {
              void deleteAll();
            }}
          >
            {t('admin:deletionConfirm')}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep({ kind: 'idle' });
            }}
          >
            {t('admin:cancel')}
          </button>
        </div>
      )}
    </section>
  );
}

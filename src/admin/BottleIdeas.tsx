// Where the shop owner meets "Template ideas" (docs/specs/admin.md): on a bottle's page ("Request
// label ideas", only with a label size) and on the start page (how many ideas wait for review).
// Without the two definitions, both say how to set them up.
import { useEffect, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import type { AdminBottle } from './api';
import { sizeText, waitingIdeas } from './ideaReview';
import { listTemplateIdeas, templateIdeasReady } from './templateIdeas';

/** Whether the shop has the definitions; null while asking, or if the shop cannot be asked. */
function useIdeasReady(): boolean | null {
  const [ready, setReady] = useState<boolean | null>(null);
  useEffect(() => {
    const run = { active: true };
    templateIdeasReady().then(
      (value) => {
        if (run.active) setReady(value);
      },
      () => undefined,
    );
    return () => {
      run.active = false;
    };
  }, []);
  return ready;
}

export function BottleIdeas({
  bottle,
  onRequest,
  onShow,
}: {
  bottle: AdminBottle;
  onRequest: () => void;
  onShow: () => void;
}) {
  const t = useT();
  const ready = useIdeasReady();
  if (ready === null) return null;
  return (
    <>
      <h3>{t('admin:bottleIdeasTitle')}</h3>
      {!ready && <p className="editor-hint">{t('admin:ideasSetup')}</p>}
      {ready && !bottle.labelSize && <p className="editor-hint">{t('admin:bottleIdeasNoSize')}</p>}
      {ready && bottle.labelSize && (
        <>
          <p>{t('admin:bottleIdeasIntro', { size: sizeText(bottle.labelSize) })}</p>
          <div className="admin-actions">
            <button type="button" onClick={onRequest}>
              {t('admin:requestIdeas')}
            </button>
            <button type="button" onClick={onShow}>
              {t('admin:showBottleIdeas')}
            </button>
          </div>
        </>
      )}
    </>
  );
}

/** The start page's section: what it is, how many ideas wait, and the way to them. */
export function IdeasSummary({ onOpen }: { onOpen: () => void }) {
  const t = useT();
  const ready = useIdeasReady();
  const [waiting, setWaiting] = useState<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    const run = { active: true };
    listTemplateIdeas().then(
      ({ ideas }) => {
        if (run.active) setWaiting(waitingIdeas(ideas));
      },
      () => undefined,
    );
    return () => {
      run.active = false;
    };
  }, [ready]);
  if (ready === null) return null;
  return (
    <>
      <h2>{t('admin:ideasTitle')}</h2>
      <p>{t('admin:ideasIntro')}</p>
      {!ready && <p className="editor-hint">{t('admin:ideasSetup')}</p>}
      {ready && (
        <>
          {waiting !== null && waiting > 0 && <p>{t('admin:ideasWaiting', { count: waiting })}</p>}
          <div className="admin-actions">
            <button type="button" onClick={onOpen}>
              {t('admin:ideasOpen')}
            </button>
          </div>
        </>
      )}
    </>
  );
}

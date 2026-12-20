// "Best-selling templates" in the admin's "Orders" tab (src/admin/ranking.ts): the Label templates
// ranked by the sales the order workflow counted. Read from the shop's metaobjects only.
import { useEffect, useId, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { listTemplateSales, type AdminBottle } from './api';
import { errorText } from './errorText';
import { rankTemplates, type TemplateSales } from './ranking';

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; sales: TemplateSales[] }
  | { kind: 'failed'; details: string };

export function TemplateRanking({ bottles }: { bottles: readonly AdminBottle[] }) {
  const t = useT();
  const headingId = useId();
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let active = true;
    listTemplateSales()
      .then((sales) => {
        if (active) setState({ kind: 'ready', sales });
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: 'failed', details: errorText(error) });
      });
    return () => {
      active = false;
    };
  }, []);

  const rows = state.kind === 'ready' ? rankTemplates(state.sales, bottles) : [];
  const anySold = rows.some((row) => row.timesSold > 0);

  return (
    <section className="admin-ranking" aria-labelledby={headingId}>
      <h3 id={headingId}>{t('admin:rankingTitle')}</h3>
      <p>{t('admin:rankingIntro')}</p>
      {state.kind === 'loading' && <p role="status">{t('admin:rankingLoading')}</p>}
      {/* Shopify's message is plain text. */}
      {state.kind === 'failed' && (
        <p role="alert" className="admin-error">
          {t('admin:rankingFailed', { details: state.details })}
        </p>
      )}
      {state.kind === 'ready' && !anySold && <p>{t('admin:rankingNone')}</p>}
      {state.kind === 'ready' && anySold && (
        <table aria-labelledby={headingId}>
          <thead>
            <tr>
              <th scope="col">{t('admin:rankingRank')}</th>
              <th scope="col">{t('admin:rankingTemplate')}</th>
              <th scope="col">{t('admin:rankingBottles')}</th>
              <th scope="col">{t('admin:rankingSold')}</th>
              <th scope="col">{t('admin:rankingLastSold')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.rank}</td>
                <th scope="row">{row.name}</th>
                <td>{row.bottles.join(', ')}</td>
                <td>{row.timesSold}</td>
                <td>{row.lastSold ?? t('admin:rankingNever')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

// The template editor in the Shopify admin: the shop's bottles; a bottle's label templates;
// one template in the designer. Everything is read from and written to the shop's metaobjects.
import { lazy, Suspense, useEffect, useId, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { setShopGraphics } from '../graphics/library';
import {
  listBottles,
  listShopGraphics,
  shopSeesGraphics,
  type AdminBottle,
  type AdminShopGraphic,
  type AdminTemplate,
  type TemplateKind,
} from './api';
import { IdeasSummary } from './BottleIdeas';
import { CollarTemplateEditor } from './CollarTemplateEditor';
import { RequestIdeas } from './RequestIdeas';
import { PhotoStyleFiles } from './PhotoStyleFiles';
import { ShopGraphics, type ShopGraphicsState } from './ShopGraphics';
import { TemplateEditor } from './TemplateEditor';
import { TemplateList } from './TemplateList';
import { TemplateRanking } from './TemplateRanking';
import { DesignsToDelete } from './DesignsToDelete';
import './admin.css';
import { errorText } from './errorText';

// Checks and draws ideas with the label renderer: loaded only when the page is opened.
const TemplateIdeasPage = lazy(() => import('./TemplateIdeasPage'));

type State =
  | { kind: 'loading' }
  | { kind: 'ready'; bottles: AdminBottle[] }
  | { kind: 'failed'; details: string };

/** Where the shop owner is: the bottles, a bottle's templates, or a template in the designer. */
type View =
  | { kind: 'bottles' }
  | { kind: 'templates'; bottleId: string }
  | {
      kind: 'editor';
      bottleId: string;
      templateKind: TemplateKind;
      template: AdminTemplate | null;
    }
  | { kind: 'graphics' }
  /** "Template ideas" (docs/specs/admin.md): all of them, or a bottle's (back to its page). */
  | { kind: 'ideas'; bottleId: string | null }
  | { kind: 'request'; bottleId: string };

/** Makes the shop's graphics available to the designer (the template editor's gallery). */
function registerShopGraphics(graphics: readonly AdminShopGraphic[]) {
  setShopGraphics(
    graphics.map(({ handle, name, url, oneColour }) => ({ handle, name, url, oneColour })),
  );
}

export function AdminApp() {
  const t = useT();
  const listId = useId();
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [view, setView] = useState<View>({ kind: 'bottles' });
  const [graphics, setGraphics] = useState<ShopGraphicsState>({ kind: 'loading' });

  // The shop's graphics: optional, so the bottles work without them.
  useEffect(() => {
    let active = true;
    Promise.all([listShopGraphics(), shopSeesGraphics()])
      .then(([list, shopSees]) => {
        registerShopGraphics(list);
        if (active) setGraphics({ kind: 'ready', graphics: list, shopSees });
      })
      .catch((error: unknown) => {
        if (active) {
          setGraphics({
            kind: 'failed',
            details: errorText(error),
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    listBottles()
      .then((bottles) => {
        if (active) setState({ kind: 'ready', bottles });
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            kind: 'failed',
            details: errorText(error),
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  /** Keeps a bottle's list of templates of a kind in step with the shop after a change. */
  function updateTemplateIds(bottleId: string, kind: TemplateKind, ids: string[]) {
    setState((current) =>
      current.kind === 'ready'
        ? {
            ...current,
            bottles: current.bottles.map((bottle) =>
              bottle.id === bottleId
                ? kind === 'label'
                  ? { ...bottle, templateIds: ids }
                  : { ...bottle, collarTemplateIds: ids }
                : bottle,
            ),
          }
        : current,
    );
  }

  const bottle =
    state.kind === 'ready' && 'bottleId' in view && view.bottleId !== null
      ? state.bottles.find((each) => each.id === view.bottleId)
      : undefined;

  return (
    <main className="admin">
      <h1>{t('admin:title')}</h1>
      {state.kind === 'loading' && <p role="status">{t('admin:loading')}</p>}
      {state.kind === 'failed' && (
        <div role="alert" className="admin-error">
          <p>{t('admin:failed')}</p>
          {/* Shopify's message is plain text. */}
          <p>{t('admin:failedHint', { details: state.details })}</p>
        </div>
      )}
      {bottle && view.kind === 'templates' && (
        <TemplateList
          bottle={bottle}
          onBack={() => {
            setView({ kind: 'bottles' });
          }}
          onEdit={(templateKind, template) => {
            setView({ kind: 'editor', bottleId: bottle.id, templateKind, template });
          }}
          onTemplateIds={(kind, ids) => {
            updateTemplateIds(bottle.id, kind, ids);
          }}
          onRequestIdeas={() => {
            setView({ kind: 'request', bottleId: bottle.id });
          }}
          onShowIdeas={() => {
            setView({ kind: 'ideas', bottleId: bottle.id });
          }}
        />
      )}
      {state.kind === 'ready' && bottle && view.kind === 'request' && (
        <RequestIdeas
          bottles={state.bottles}
          bottleId={bottle.id}
          onBack={() => {
            setView({ kind: 'templates', bottleId: bottle.id });
          }}
          onShowIdeas={() => {
            setView({ kind: 'ideas', bottleId: bottle.id });
          }}
        />
      )}
      {state.kind === 'ready' && view.kind === 'ideas' && (
        <Suspense fallback={<p role="status">{t('admin:ideasLoading')}</p>}>
          <TemplateIdeasPage
            bottles={state.bottles}
            bottleId={view.bottleId}
            onBack={() => {
              setView(
                view.bottleId === null
                  ? { kind: 'bottles' }
                  : { kind: 'templates', bottleId: view.bottleId },
              );
            }}
            onTemplateIds={(bottleId, ids) => {
              updateTemplateIds(bottleId, 'label', ids);
            }}
          />
        </Suspense>
      )}
      {bottle && view.kind === 'editor' && view.templateKind === 'collar' && (
        <CollarTemplateEditor
          bottle={bottle}
          template={view.template}
          onBack={() => {
            setView({ kind: 'templates', bottleId: bottle.id });
          }}
          onTemplateIds={(ids) => {
            updateTemplateIds(bottle.id, 'collar', ids);
          }}
        />
      )}
      {bottle && view.kind === 'editor' && view.templateKind === 'label' && (
        <TemplateEditor
          bottle={bottle}
          template={view.template}
          onBack={() => {
            setView({ kind: 'templates', bottleId: bottle.id });
          }}
          onTemplateIds={(ids) => {
            updateTemplateIds(bottle.id, 'label', ids);
          }}
        />
      )}
      {view.kind === 'graphics' && (
        <ShopGraphics
          state={graphics}
          onBack={() => {
            setView({ kind: 'bottles' });
          }}
          onUploaded={(graphic) => {
            setGraphics((current) => {
              const list = [...(current.kind === 'ready' ? current.graphics : []), graphic];
              registerShopGraphics(list);
              return {
                kind: 'ready',
                graphics: list,
                shopSees: current.kind !== 'ready' || current.shopSees,
              };
            });
          }}
          onPublished={(id) => {
            setGraphics((current) =>
              current.kind === 'ready'
                ? {
                    ...current,
                    graphics: current.graphics.map((graphic) =>
                      graphic.id === id ? { ...graphic, active: true } : graphic,
                    ),
                  }
                : current,
            );
          }}
        />
      )}
      {state.kind === 'ready' && view.kind === 'bottles' && (
        <section aria-labelledby={listId}>
          <p className="admin-intro">{t('admin:intro')}</p>
          <h2 id={listId}>{t('admin:bottles')}</h2>
          {state.bottles.length === 0 && <p>{t('admin:noBottles')}</p>}
          <ul className="admin-bottles" aria-labelledby={listId}>
            {state.bottles.map((each) => (
              <li key={each.id}>
                <button
                  type="button"
                  onClick={() => {
                    setView({ kind: 'templates', bottleId: each.id });
                  }}
                >
                  <strong>{each.name}</strong>
                  <span>
                    {t('admin:shape')}: <code>{each.shape}</code>
                  </span>
                  <span>
                    {t('admin:labelSize')}:{' '}
                    {each.labelSize
                      ? `${String(each.labelSize.widthMm)} × ${String(each.labelSize.heightMm)} mm`
                      : t('admin:sizeMissing')}
                  </span>
                  <span>
                    {t('admin:templates')}: {each.templateIds.length}
                  </span>
                  {each.collar && (
                    <span>
                      {t('admin:collarTemplates')}: {each.collarTemplateIds.length}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <TemplateRanking bottles={state.bottles} />
          <IdeasSummary
            onOpen={() => {
              setView({ kind: 'ideas', bottleId: null });
            }}
          />
          <DesignsToDelete />
          <PhotoStyleFiles />
          <h2>{t('admin:graphics')}</h2>
          <p>{t('admin:graphicsIntro')}</p>
          <button
            type="button"
            onClick={() => {
              setView({ kind: 'graphics' });
            }}
          >
            {t('admin:manageGraphics')}
          </button>
        </section>
      )}
    </main>
  );
}

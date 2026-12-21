// The app's page in the Shopify admin, in five tabs (docs/specs/admin.md): all label templates,
// the bottles with what they offer, ideas from Claude, orders, and settings. Everything is read
// from and written to the shop's metaobjects.
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import { setShopGraphics } from '../graphics/library';
import type { LabelSize } from '../print/geometry';
import {
  listShopGraphics,
  shopSeesGraphics,
  type AdminBottle,
  type AdminShopGraphic,
  type AdminTemplate,
  type TemplateKind,
} from './api';
import { BottlesPage } from './BottlesPage';
import { CollarTemplateEditor } from './CollarTemplateEditor';
import { FullCoverTemplateEditor } from './FullCoverTemplateEditor';
import { DesignsToDelete } from './DesignsToDelete';
import { errorText } from './errorText';
import { useWaitingIdeas } from './ideasStatus';
import { PhotoStyleFiles } from './PhotoStyleFiles';
import { PrintFromDesign } from './PrintFromDesign';
import { RequestIdeas } from './RequestIdeas';
import { ShopGraphics, type ShopGraphicsState } from './ShopGraphics';
import { TemplateEditor } from './TemplateEditor';
import { TemplateRanking } from './TemplateRanking';
import type { GalleryState, TemplateStart } from './TemplatesPage';
import { useShop } from './useShop';
import './admin.css';

// With the library's hundred templates, and the label renderer: loaded only when opened.
const TemplatesPage = lazy(() => import('./TemplatesPage'));
const RecreatePage = lazy(() => import('./RecreatePage'));
const TemplateIdeasPage = lazy(() => import('./TemplateIdeasPage'));

const TABS = [
  { id: 'templates', name: 'admin:tabTemplates' },
  { id: 'bottles', name: 'admin:bottles' },
  { id: 'ideas', name: 'admin:tabIdeas' },
  { id: 'orders', name: 'admin:tabOrders' },
  { id: 'settings', name: 'admin:tabSettings' },
] as const;
type Tab = (typeof TABS)[number]['id'];

/** Where the shop owner is. `back`: where a page opened from another one returns to. */
type View =
  | { kind: 'templates' }
  | { kind: 'bottles' }
  /** The ideas for one bottle, or all of them. */
  | { kind: 'ideas'; bottleId: string | null }
  | { kind: 'orders' }
  | { kind: 'settings' }
  | { kind: 'recreate'; bottleId: string; keys: string[] }
  | { kind: 'request'; bottleId: string | null; brief: string; back: View }
  | {
      kind: 'editor';
      bottleId: string;
      /** The template's own label size, if it is not edited at the bottle's. */
      labelSize: LabelSize | null;
      templateKind: TemplateKind;
      template: AdminTemplate | null;
      /** What a new template starts with. */
      start: TemplateStart | null;
      back: View;
    };

const tabOf = (view: View): Tab =>
  view.kind === 'editor' || view.kind === 'request'
    ? tabOf(view.back)
    : view.kind === 'recreate'
      ? 'templates'
      : view.kind;

const BACK_KEYS: Partial<Record<View['kind'], string>> = {
  bottles: 'admin:back',
  ideas: 'admin:backToIdeas',
  recreate: 'admin:backToReview',
};

/** Makes the shop's graphics available to the designer (the template editor's gallery). */
function registerShopGraphics(graphics: readonly AdminShopGraphic[]) {
  setShopGraphics(
    graphics.map(({ handle, name, url, oneColour }) => ({ handle, name, url, oneColour })),
  );
}

export function AdminApp() {
  const t = useT();
  const shop = useShop();
  const { state, bottles, message } = shop;
  const [view, setView] = useState<View>({ kind: 'templates' });
  const [gallery, setGallery] = useState<GalleryState>({
    place: 'all',
    occasion: 'all',
    kind: 'all',
    search: '',
    picked: [],
    open: null,
  });
  const [graphics, setGraphics] = useState<ShopGraphicsState>({ kind: 'loading' });
  const waiting = useWaitingIdeas(view.kind === 'ideas');
  const scroll = useRef(0);

  // The shop's graphics: optional, so everything else works without them.
  useEffect(() => {
    let active = true;
    Promise.all([listShopGraphics(), shopSeesGraphics()])
      .then(([list, shopSees]) => {
        registerShopGraphics(list);
        if (active) setGraphics({ kind: 'ready', graphics: list, shopSees });
      })
      .catch((error: unknown) => {
        if (active) setGraphics({ kind: 'failed', details: errorText(error) });
      });
    return () => {
      active = false;
    };
  }, []);

  // Another page starts at its top; the long gallery is where it was left.
  useLayoutEffect(() => {
    window.scrollTo(0, view.kind === 'templates' ? scroll.current : 0);
  }, [view.kind]);

  function go(next: View) {
    shop.say(null);
    show(next);
  }
  /** Like go, but the message stays (it says what was just saved). */
  function show(next: View) {
    if (view.kind === 'templates') scroll.current = window.scrollY;
    // The designer and an approved idea change templates.
    if (view.kind === 'editor' || view.kind === 'ideas') shop.refresh();
    setView(next);
  }
  const edit = (
    bottle: AdminBottle,
    templateKind: TemplateKind,
    template: AdminTemplate | null,
    more: { labelSize?: LabelSize; start?: TemplateStart | null } = {},
  ) => {
    go({
      kind: 'editor',
      bottleId: bottle.id,
      labelSize: more.labelSize ?? null,
      templateKind,
      template,
      start: more.start ?? null,
      back: view,
    });
  };

  const found =
    'bottleId' in view ? bottles.find((bottle) => bottle.id === view.bottleId) : undefined;
  const tab = tabOf(view);
  const loadingTemplates = <p role="status">{t('admin:loadingTemplates')}</p>;

  return (
    <main className="admin">
      <header className="admin-header">
        <h1>{t('admin:title')}</h1>
        <nav aria-label={t('admin:sections')}>
          {TABS.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              aria-current={id === tab ? 'page' : undefined}
              onClick={() => {
                go(id === 'ideas' ? { kind: id, bottleId: null } : { kind: id });
              }}
            >
              {t(name)}
              {id === 'ideas' && waiting > 0 && (
                <span className="admin-badge" title={t('admin:ideasWaiting', { count: waiting })}>
                  {waiting}
                </span>
              )}
            </button>
          ))}
        </nav>
      </header>
      {message && (
        <p
          role={message.kind === 'failed' ? 'alert' : 'status'}
          className={
            message.kind === 'failed' ? 'admin-message admin-error' : 'admin-message admin-done'
          }
        >
          {message.text}
        </p>
      )}
      {state.kind === 'loading' && <p role="status">{t('admin:loading')}</p>}
      {state.kind === 'failed' && (
        <div role="alert" className="admin-error">
          <p>{t('admin:failed')}</p>
          {/* Shopify's message is plain text. */}
          <p>{t('admin:failedHint', { details: state.details })}</p>
        </div>
      )}
      {state.kind === 'ready' && view.kind === 'templates' && (
        <Suspense fallback={loadingTemplates}>
          <TemplatesPage
            shop={shop}
            gallery={gallery}
            onGallery={(change) => {
              setGallery((current) => ({ ...current, ...change }));
            }}
            onAskIdeas={() => {
              go({ kind: 'ideas', bottleId: null });
            }}
            onNew={(bottle, start, kind) => {
              edit(bottle, kind, null, { start });
            }}
            onEdit={(bottle, template, labelSize, kind) => {
              edit(bottle, kind, template, kind === 'label' ? { labelSize } : {});
            }}
            onRecreate={(bottle, keys) => {
              go({ kind: 'recreate', bottleId: bottle.id, keys });
            }}
          />
        </Suspense>
      )}
      {view.kind === 'recreate' && found && (
        <Suspense fallback={loadingTemplates}>
          <RecreatePage
            shop={shop}
            bottle={found}
            keys={view.keys}
            onKeys={(keys) => {
              setView({ ...view, keys });
            }}
            onBack={() => {
              go({ kind: 'templates' });
            }}
            onSaved={() => {
              setGallery((current) => ({ ...current, picked: [] }));
              setView({ kind: 'templates' });
            }}
            onAdjust={(start) => {
              edit(found, 'label', null, { start });
            }}
            onAskClaude={(name) => {
              go({
                kind: 'request',
                bottleId: found.id,
                brief: t('admin:askClaudeBrief', { name }),
                back: view,
              });
            }}
          />
        </Suspense>
      )}
      {state.kind === 'ready' && view.kind === 'bottles' && (
        <BottlesPage
          shop={shop}
          onAdd={(bottle) => {
            setGallery((current) => ({ ...current, place: 'all', open: null }));
            show({ kind: 'templates' });
            shop.say({ kind: 'done', text: t('admin:chooseFor', { bottle: bottle.name }) });
          }}
          onEdit={(bottle, kind, template) => {
            edit(bottle, kind, template);
          }}
          onRequestIdeas={(bottle) => {
            go({ kind: 'request', bottleId: bottle.id, brief: '', back: view });
          }}
        />
      )}
      {state.kind === 'ready' && view.kind === 'ideas' && (
        <Suspense fallback={<p role="status">{t('admin:ideasLoading')}</p>}>
          <TemplateIdeasPage
            bottles={bottles}
            bottleId={view.bottleId}
            onRequest={() => {
              go({ kind: 'request', bottleId: null, brief: '', back: view });
            }}
            onTemplateIds={(bottleId, ids) => {
              shop.setTemplateIds(bottleId, 'label', ids);
            }}
          />
        </Suspense>
      )}
      {state.kind === 'ready' && view.kind === 'request' && (
        <RequestIdeas
          bottles={bottles}
          bottleId={view.bottleId}
          brief={view.brief}
          backLabel={t(BACK_KEYS[view.back.kind] ?? 'admin:backToTemplates')}
          onBack={() => {
            go(view.back);
          }}
          onShowIdeas={() => {
            go({ kind: 'ideas', bottleId: view.bottleId });
          }}
        />
      )}
      {found && view.kind === 'editor' && view.templateKind === 'collar' && (
        <CollarTemplateEditor
          bottle={found}
          template={view.template}
          backLabel={t(BACK_KEYS[view.back.kind] ?? 'admin:backToTemplates')}
          onBack={() => {
            go(view.back);
          }}
          onTemplateIds={(ids) => {
            shop.setTemplateIds(found.id, 'collar', ids);
          }}
        />
      )}
      {found && view.kind === 'editor' && view.templateKind === 'fullCover' && (
        <FullCoverTemplateEditor
          bottle={found}
          template={view.template}
          start={view.start}
          backLabel={t(BACK_KEYS[view.back.kind] ?? 'admin:backToTemplates')}
          onBack={() => {
            go(view.back);
          }}
          onTemplateIds={(ids) => {
            shop.setTemplateIds(found.id, 'fullCover', ids);
          }}
        />
      )}
      {found && view.kind === 'editor' && view.templateKind === 'label' && (
        <TemplateEditor
          bottle={view.labelSize ? { ...found, labelSize: view.labelSize } : found}
          template={view.template}
          start={view.start}
          backLabel={t(BACK_KEYS[view.back.kind] ?? 'admin:backToTemplates')}
          onBack={() => {
            go(view.back);
          }}
          onTemplateIds={(ids) => {
            shop.setTemplateIds(found.id, 'label', ids);
          }}
        />
      )}
      {state.kind === 'ready' && view.kind === 'orders' && (
        <div className="admin-page">
          <h2>{t('admin:tabOrders')}</h2>
          <PrintFromDesign bottles={bottles} />
          <DesignsToDelete />
          <TemplateRanking bottles={bottles} />
        </div>
      )}
      {view.kind === 'settings' && (
        <div className="admin-page">
          <h2>{t('admin:tabSettings')}</h2>
          <ShopGraphics
            state={graphics}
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
          <PhotoStyleFiles />
        </div>
      )}
    </main>
  );
}

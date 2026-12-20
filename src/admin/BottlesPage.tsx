// "Bottles" (docs/specs/admin.md): for every bottle, what buyers see and in which order; taking a
// template off, a new one, ideas from Claude; and the collar templates of bottles that offer the
// collar label.
import { useId, useMemo, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import type { AdminBottle, AdminTemplate, TemplateKind } from './api';
import { collarBottle } from './collar';
import { CollarTemplates } from './CollarTemplates';
import { useIdeasReady } from './ideasStatus';
import { sizeText } from './ideaReview';
import { moveTemplate, type Move } from './order';
import { PreviewInView, storedDesign } from './previews';
import { SHOP_LIST_LIMIT, type Shop } from './useShop';

interface BottlesPageProps {
  shop: Shop;
  /** To the gallery, to choose templates for this bottle. */
  onAdd: (bottle: AdminBottle) => void;
  onEdit: (bottle: AdminBottle, kind: TemplateKind, template: AdminTemplate | null) => void;
  onRequestIdeas: (bottle: AdminBottle) => void;
}

export function BottlesPage(props: BottlesPageProps) {
  const t = useT();
  const titleId = useId();
  const { bottles, templatesError } = props.shop;
  const ideasReady = useIdeasReady();
  return (
    <section className="admin-page" aria-labelledby={titleId}>
      <h2 id={titleId}>{t('admin:bottles')}</h2>
      <p className="admin-intro">{t('admin:bottlesIntro')}</p>
      {bottles.length === 0 && <p>{t('admin:noBottles')}</p>}
      {templatesError !== null && (
        <p role="alert" className="admin-error">
          {t('admin:templatesFailed', { details: templatesError })}
        </p>
      )}
      {bottles.map((bottle) => (
        <Shelf key={bottle.id} {...props} bottle={bottle} ideasReady={ideasReady === true} />
      ))}
    </section>
  );
}

function Shelf({
  bottle,
  shop,
  ideasReady,
  onAdd,
  onEdit,
  onRequestIdeas,
}: BottlesPageProps & { bottle: AdminBottle; ideasReady: boolean }) {
  const t = useT();
  const titleId = useId();
  const listId = useId();
  const { templates } = shop;
  const { templateIds } = bottle;
  const shown = useMemo(() => {
    const byId = new Map(templates?.map((template) => [template.id, template]));
    return templateIds.flatMap((id) => byId.get(id) ?? []);
  }, [templates, templateIds]);
  const shownIds = shown.map((template) => template.id);

  return (
    <section className="admin-shelf" aria-labelledby={titleId}>
      <div className="admin-page-head">
        <div>
          {/* The bottle's name is the shop's own text. */}
          <h3 id={titleId}>{bottle.name}</h3>
          <p className="editor-hint">
            {t('admin:labelSize')}:{' '}
            {bottle.labelSize ? sizeText(bottle.labelSize) : t('admin:sizeMissing')} ·{' '}
            {t('admin:shape')}: {bottle.shape}
          </p>
        </div>
        <div className="admin-actions">
          <button
            type="button"
            className="export-primary"
            onClick={() => {
              onAdd(bottle);
            }}
          >
            {t('admin:addTemplates')}
          </button>
          <button
            type="button"
            onClick={() => {
              onEdit(bottle, 'label', null);
            }}
          >
            {t('admin:newTemplate')}
          </button>
          {ideasReady && bottle.labelSize && (
            <button
              type="button"
              onClick={() => {
                onRequestIdeas(bottle);
              }}
            >
              {t('admin:requestIdeas')}
            </button>
          )}
        </div>
      </div>
      {!bottle.labelSize && (
        <p className="editor-hint">
          {t('admin:sizeDefault')}
          {ideasReady && ` ${t('admin:bottleIdeasNoSize')}`}
        </p>
      )}
      <h4 id={listId}>{t('admin:templates')}</h4>
      {shown.length > SHOP_LIST_LIMIT && (
        <p className="admin-warning">
          {t('admin:tooMany', { number: shown.length, max: SHOP_LIST_LIMIT })}
        </p>
      )}
      {templates === null && <p role="status">{t('admin:loadingTemplates')}</p>}
      {templates !== null && shown.length === 0 && <p>{t('admin:noTemplates')}</p>}
      {shown.length > 0 && (
        <ul className="admin-shelf-list" aria-labelledby={listId}>
          {shown.map((template, index) => (
            <ShelfItem
              key={template.id}
              template={template}
              place={index}
              last={index === shown.length - 1}
              busy={shop.busy}
              onEdit={() => {
                onEdit(bottle, 'label', template);
              }}
              onMove={(move) =>
                void shop.reorder(bottle, moveTemplate(templateIds, shownIds, template.id, move))
              }
              onTakeOff={() => void shop.takeOff(bottle, [template.id], template.name)}
            />
          ))}
        </ul>
      )}
      {collarBottle(bottle) ? (
        <CollarTemplates
          bottle={bottle}
          onEdit={(template) => {
            onEdit(bottle, 'collar', template);
          }}
          onTemplateIds={(ids) => {
            shop.setTemplateIds(bottle.id, 'collar', ids);
          }}
        />
      ) : (
        <p className="editor-hint">{t('admin:collarNotOffered')}</p>
      )}
    </section>
  );
}

const PREVIEW_PX = 320;

function ShelfItem({
  template,
  place,
  last,
  busy,
  onEdit,
  onMove,
  onTakeOff,
}: {
  template: AdminTemplate;
  place: number;
  last: boolean;
  busy: boolean;
  onEdit: () => void;
  onMove: (move: Move) => void;
  onTakeOff: () => void;
}) {
  const t = useT();
  const [confirming, setConfirming] = useState(false);
  const design = useMemo(() => storedDesign(template), [template]);
  const { name } = template;
  const move = (to: Move, key: string, sign: string, off: boolean) => (
    <button
      type="button"
      aria-label={`${t(key)}: ${name}`}
      title={t(key)}
      aria-disabled={busy || off}
      onClick={() => {
        if (!off) onMove(to);
      }}
    >
      {sign}
    </button>
  );
  return (
    <li>
      {design ? (
        <PreviewInView design={design} px={PREVIEW_PX} />
      ) : (
        <p className="admin-error">{t('admin:brokenTemplate')}</p>
      )}
      {/* The name is the shop's own text. */}
      <strong>{name}</strong>
      <span className="admin-shelf-buttons">
        {move('front', 'admin:moveFront', '⇤', place === 0)}
        {move('left', 'admin:moveLeft', '←', place === 0)}
        {move('right', 'admin:moveRight', '→', last)}
      </span>
      {confirming ? (
        <span className="admin-shelf-buttons">
          <button type="button" aria-disabled={busy} onClick={onTakeOff}>
            {t('admin:confirmUnlink')}
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirming(false);
            }}
          >
            {t('admin:cancel')}
          </button>
        </span>
      ) : (
        <span className="admin-shelf-buttons">
          <button type="button" aria-label={`${t('admin:edit')}: ${name}`} onClick={onEdit}>
            {t('admin:edit')}
          </button>
          <button
            type="button"
            aria-label={`${t('admin:unlink')}: ${name}`}
            title={t('admin:unlink')}
            onClick={() => {
              setConfirming(true);
            }}
          >
            ×
          </button>
        </span>
      )}
    </li>
  );
}

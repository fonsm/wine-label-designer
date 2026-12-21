// "Bottles" (docs/specs/admin.md): for every bottle, what buyers see and in which order; taking a
// template off, a new one, ideas from Claude; the collar templates of bottles that offer the
// collar label, and the full-cover templates of bottles with a full cover.
import { useId, useMemo, useState, type DragEvent, type ReactNode } from 'react';
import { useT } from '../i18n/I18nContext';
import { BottleSilhouette } from '../templates/BottleSilhouette';
import { occasionsIn, templateOccasion } from '../templates/occasions';
import type { AdminBottle, AdminTemplate, TemplateKind } from './api';
import { bottlePicture } from './bottlePicture';
import { collarBottle } from './collar';
import { CollarTemplates } from './CollarTemplates';
import { FullCoverTemplates } from './FullCoverTemplates';
import {
  CrossIcon,
  EditIcon,
  FrontIcon,
  IdeaIcon,
  LeftIcon,
  PlusIcon,
  RightIcon,
  WithIcon,
} from './icons';
import { useIdeasReady } from './ideasStatus';
import { sizeText } from './ideaReview';
import { groupToFront, moveTemplate, placeTemplate, type Move } from './order';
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
      {bottles.some((bottle) => !collarBottle(bottle)) && (
        <p className="editor-hint">{t('admin:collarHow')}</p>
      )}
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
  // As buyers find them in step 1.
  const occasions = useMemo(
    () =>
      shown.map((template) => ({
        id: template.id,
        occasion: templateOccasion(template.occasion, storedDesign(template)?.templateId ?? ''),
      })),
    [shown],
  );
  const [all, setAll] = useState(false);
  const visible = all ? shown : shown.slice(0, FIRST_SHOWN);
  const picture = bottlePicture(bottle);
  /** The template being dragged, and the one it would be put next to. */
  const [dragged, setDragged] = useState<string | null>(null);
  const [target, setTarget] = useState<{ id: string; after: boolean } | null>(null);

  function drop() {
    if (dragged !== null && target !== null) {
      const next = shownIds[shownIds.indexOf(target.id) + 1] ?? null;
      const before = target.after ? next : target.id;
      if (before !== dragged)
        void shop.reorder(bottle, placeTemplate(templateIds, shownIds, dragged, before));
    }
    setDragged(null);
    setTarget(null);
  }

  return (
    <section className="admin-shelf" aria-labelledby={titleId}>
      <div className="admin-page-head">
        <div className="admin-shelf-title">
          {picture && (
            <span className="admin-shelf-bottle">
              <BottleSilhouette {...picture} />
            </span>
          )}
          <div>
            {/* The bottle's name is the shop's own text. */}
            <h3 id={titleId}>{bottle.name}</h3>
            <p className="editor-hint">
              {t('admin:labelSize')}:{' '}
              {bottle.labelSize ? sizeText(bottle.labelSize) : t('admin:sizeMissing')} ·{' '}
              {t('admin:shape')}: {bottle.shape}
              {!collarBottle(bottle) && (
                <>
                  {' · '}
                  <span>{t('admin:collarNotOffered')}</span>
                </>
              )}
            </p>
          </div>
        </div>
        <div className="admin-actions">
          <button
            type="button"
            className="export-primary"
            onClick={() => {
              onAdd(bottle);
            }}
          >
            <WithIcon icon={<PlusIcon />}>{t('admin:addTemplates')}</WithIcon>
          </button>
          <button
            type="button"
            onClick={() => {
              onEdit(bottle, 'label', null);
            }}
          >
            <WithIcon icon={<PlusIcon />}>{t('admin:newTemplate')}</WithIcon>
          </button>
          {ideasReady && bottle.labelSize && (
            <button
              type="button"
              onClick={() => {
                onRequestIdeas(bottle);
              }}
            >
              <WithIcon icon={<IdeaIcon />}>{t('admin:requestIdeas')}</WithIcon>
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
      {occasionsIn(occasions).length > 0 && (
        <div role="group" aria-label={t('admin:showFirst')} className="admin-chips">
          <span>{t('admin:showFirst')}</span>
          {occasionsIn(occasions).map((occasion) => {
            const group = occasions.filter((each) => each.occasion === occasion);
            const next = groupToFront(
              templateIds,
              shownIds,
              group.map(({ id }) => id),
            );
            const name = t(`templates:occasions.${occasion}`);
            return (
              <button
                key={occasion}
                type="button"
                aria-disabled={shop.busy || next === templateIds}
                onClick={() => {
                  if (next === templateIds) return;
                  const text = t('admin:shownFirst', { occasion: name, bottle: bottle.name });
                  void shop.reorder(bottle, next, text);
                }}
              >
                {name}
              </button>
            );
          })}
        </div>
      )}
      {shown.length > 1 && <p className="editor-hint">{t('admin:orderHint')}</p>}
      {shown.length > 0 && (
        <ul
          className="admin-shelf-list"
          aria-labelledby={listId}
          // Here, not at each card: a drop in the gap where the line is counts too.
          onDragOver={(event) => {
            if (dragged !== null && target !== null) event.preventDefault();
          }}
          onDrop={(event) => {
            event.preventDefault();
            drop();
          }}
        >
          {visible.map((template, index) => (
            <ShelfItem
              key={template.id}
              template={template}
              place={index}
              last={index === shown.length - 1}
              busy={shop.busy}
              dragged={template.id === dragged}
              mark={target?.id === template.id ? (target.after ? 'after' : 'before') : null}
              onDrag={() => {
                setDragged(template.id);
              }}
              onDragOver={(after) => {
                if (dragged === null) return false;
                if (target?.id !== template.id || target.after !== after)
                  setTarget({ id: template.id, after });
                return true;
              }}
              onDragEnd={() => {
                setDragged(null);
                setTarget(null);
              }}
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
      {shown.length > FIRST_SHOWN && (
        <button
          type="button"
          className="admin-show-all"
          aria-expanded={all}
          onClick={() => {
            setAll(!all);
          }}
        >
          {all ? t('admin:showFewer') : t('admin:showAll', { count: shown.length })}
        </button>
      )}
      {collarBottle(bottle) && (
        <CollarTemplates
          bottle={bottle}
          onEdit={(template) => {
            onEdit(bottle, 'collar', template);
          }}
          onTemplateIds={(ids) => {
            shop.setTemplateIds(bottle.id, 'collar', ids);
          }}
        />
      )}
      {bottle.fullCover && (
        <FullCoverTemplates
          bottle={bottle}
          onEdit={(template) => {
            onEdit(bottle, 'fullCover', template);
          }}
          onTemplateIds={(ids) => {
            shop.setTemplateIds(bottle.id, 'fullCover', ids);
          }}
        />
      )}
    </section>
  );
}

const PREVIEW_PX = 320;
/** Two rows on a wide screen; the others on request. */
const FIRST_SHOWN = 14;

function ShelfItem({
  template,
  place,
  last,
  busy,
  dragged,
  mark,
  onDrag,
  onDragOver,
  onDragEnd,
  onEdit,
  onMove,
  onTakeOff,
}: {
  template: AdminTemplate;
  place: number;
  last: boolean;
  busy: boolean;
  /** It is being dragged. */
  dragged: boolean;
  /** The dragged template would be put before or after this one. */
  mark: 'before' | 'after' | null;
  onDrag: () => void;
  /** Something is dragged over its left or right (`after`) half; false if it is no template. */
  onDragOver: (after: boolean) => boolean;
  onDragEnd: () => void;
  onEdit: () => void;
  onMove: (move: Move) => void;
  onTakeOff: () => void;
}) {
  const t = useT();
  const [confirming, setConfirming] = useState(false);
  /** "Cancel" was chosen: the focus goes back to the button that asked. */
  const [cancelled, setCancelled] = useState(false);
  const design = useMemo(() => storedDesign(template), [template]);
  const { name } = template;
  const move = (to: Move, key: string, sign: ReactNode, off: boolean) => (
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
  const classes = [dragged && 'admin-dragged', mark && `admin-drop-${mark}`];
  return (
    <li
      // With the mouse; the arrows do the same for keyboard and touch (WCAG 2.5.7).
      draggable={!busy && !confirming}
      className={classes.filter(Boolean).join(' ') || undefined}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        // Firefox drags only with data.
        event.dataTransfer.setData('text/plain', name);
        onDrag();
      }}
      onDragOver={(event: DragEvent<HTMLLIElement>) => {
        const { left, width } = event.currentTarget.getBoundingClientRect();
        if (onDragOver(event.clientX > left + width / 2)) event.preventDefault();
      }}
      onDragEnd={onDragEnd}
    >
      {design ? (
        <PreviewInView design={design} px={PREVIEW_PX} />
      ) : (
        <p className="admin-error">{t('admin:brokenTemplate')}</p>
      )}
      {/* The name is the shop's own text. */}
      <p className="admin-shelf-name">
        <span className="admin-shelf-place">{place + 1}</span>
        <strong>{name}</strong>
      </p>
      {confirming ? (
        <div className="admin-shelf-ask">
          <p>{t('admin:unlinkAsk')}</p>
          <button type="button" autoFocus aria-disabled={busy} onClick={onTakeOff}>
            {t('admin:confirmUnlink')}
          </button>
          <button
            type="button"
            onClick={() => {
              setCancelled(true);
              setConfirming(false);
            }}
          >
            {t('admin:cancel')}
          </button>
        </div>
      ) : (
        <div className="admin-shelf-actions">
          <span className="admin-shelf-buttons">
            {move('front', 'admin:moveFront', <FrontIcon />, place === 0)}
            {move('left', 'admin:moveLeft', <LeftIcon />, place === 0)}
            {move('right', 'admin:moveRight', <RightIcon />, last)}
          </span>
          <span className="admin-shelf-buttons">
            <button
              type="button"
              aria-label={`${t('admin:edit')}: ${name}`}
              title={t('admin:edit')}
              onClick={onEdit}
            >
              <EditIcon />
            </button>
            <button
              type="button"
              autoFocus={cancelled}
              aria-label={`${t('admin:unlink')}: ${name}`}
              title={t('admin:unlink')}
              onClick={() => {
                setConfirming(true);
              }}
            >
              <CrossIcon />
            </button>
          </span>
        </div>
      )}
    </li>
  );
}

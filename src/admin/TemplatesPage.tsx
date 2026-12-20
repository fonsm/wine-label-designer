// "Templates", the admin's start page (docs/specs/admin.md, "One gallery"): every label template
// as a card, the shop's own and the app's library, with all its label sizes; filters; a chosen
// card's panel, with what it can do on each bottle; and a bar that offers several at once.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import type { Design } from '../model/schema';
import type { LabelSize } from '../print/geometry';
import { OCCASIONS, type Occasion } from '../templates/occasions';
import type { AdminBottle, AdminTemplate } from './api';
import {
  bottleState,
  familyOn,
  previewVersion,
  templateFamilies,
  type TemplateFamily,
} from './families';
import { CopyIcon, CrossIcon, EditIcon, IdeaIcon, PlusIcon, SearchIcon, WithIcon } from './icons';
import { sizeText } from './ideaReview';
import { labelSizeOf, libraryNameKey } from './library';
import { DrawnPreview, PreviewInView } from './previews';
import { recreated } from './recreate';
import type { Shop } from './useShop';

/** What the shop owner set on the page; kept while they are in the designer. */
export interface GalleryState {
  /** 'all', 'none' (on no bottle) or a bottle's id. */
  place: string;
  occasion: Occasion | 'all';
  search: string;
  picked: readonly string[];
  open: string | null;
}

export interface TemplateStart {
  name: string;
  design: Design;
  /** The occasion the shop owner chose for the template it starts from. */
  occasion: Occasion | null;
}

interface TemplatesPageProps {
  shop: Shop;
  gallery: GalleryState;
  onGallery: (change: Partial<GalleryState>) => void;
  onAskIdeas: () => void;
  /** A new template for a bottle, empty or from a design. */
  onNew: (bottle: AdminBottle, start: TemplateStart | null) => void;
  /** Edit a template of the shop at its own label size. */
  onEdit: (bottle: AdminBottle, template: AdminTemplate, size: LabelSize) => void;
  /** Lay templates out again for a bottle of another label size. */
  onRecreate: (bottle: AdminBottle, keys: string[]) => void;
}

const CARD_PX = 400;
const PANEL_PX = 640;

export default function TemplatesPage(props: TemplatesPageProps) {
  const { shop, gallery, onGallery, onRecreate } = props;
  const { bottles, templates } = shop;
  const t = useT();
  const titleId = useId();
  const [choosing, setChoosing] = useState(false);
  const families = useMemo(
    () => (templates ? templateFamilies(templates, (id) => t(libraryNameKey(id))) : null),
    [templates, t],
  );
  const placeBottle = bottles.find((bottle) => bottle.id === gallery.place) ?? null;
  const query = gallery.search.trim().toLowerCase();
  const onAny = (family: TemplateFamily) => bottles.some((bottle) => familyOn(family, bottle));
  const inPlace = (family: TemplateFamily) =>
    placeBottle ? familyOn(family, placeBottle) : gallery.place === 'none' ? !onAny(family) : true;
  const shown = (families ?? []).filter(
    (family) =>
      (gallery.occasion === 'all' || family.occasion === gallery.occasion) &&
      inPlace(family) &&
      family.name.toLowerCase().includes(query),
  );
  const open = families?.find((family) => family.key === gallery.open);
  const picked = (families ?? []).filter((family) => gallery.picked.includes(family.key));

  /** Offers them if every one has the bottle's label size; otherwise opens the review. */
  function offer(chosen: readonly TemplateFamily[], bottle: AdminBottle) {
    if (shop.busy) return;
    const wanted = chosen
      .map((family) => ({ family, state: bottleState(family, bottle) }))
      .filter(({ state }) => state.kind !== 'offered' && state.kind !== 'broken');
    if (wanted.length === 0) {
      shop.say({ kind: 'done', text: t('admin:offeredAlready', { bottle: bottle.name }) });
      return;
    }
    const items = wanted.flatMap(({ family, state }) =>
      state.kind === 'ready' && state.version.design
        ? [
            {
              name: family.name,
              design: { ...state.version.design, bottleId: bottle.shape },
              template: state.version.shop,
              occasion: family.chosenOccasion,
            },
          ]
        : [],
    );
    if (items.length < wanted.length) {
      onRecreate(
        bottle,
        wanted.map(({ family }) => family.key),
      );
      return;
    }
    void shop.offer(bottle, items).then((done) => {
      if (done) onGallery({ picked: [] });
    });
  }

  function toggle(key: string) {
    onGallery({
      picked: gallery.picked.includes(key)
        ? gallery.picked.filter((each) => each !== key)
        : [...gallery.picked, key],
    });
  }

  return (
    <section className="admin-page" aria-labelledby={titleId}>
      <div className="admin-page-head">
        <h2 id={titleId}>{t('admin:tabTemplates')}</h2>
        <div className="admin-actions">
          <button type="button" onClick={props.onAskIdeas}>
            <WithIcon icon={<IdeaIcon />}>{t('admin:requestIdeas')}</WithIcon>
          </button>
          <button
            type="button"
            className="export-primary"
            aria-expanded={choosing}
            onClick={() => {
              setChoosing(!choosing);
            }}
          >
            <WithIcon icon={<PlusIcon />}>{t('admin:newTemplate')}</WithIcon>
          </button>
        </div>
      </div>
      {choosing && (
        <BottleChoice
          label={t('admin:newFor')}
          bottles={bottles}
          onChoose={(bottle) => {
            props.onNew(bottle, null);
          }}
        />
      )}
      <div className="admin-filters">
        <Chips
          label={t('admin:offeredOn')}
          value={gallery.place}
          choices={[
            { value: 'all', name: t('admin:filterAll') },
            ...bottles.map((bottle) => ({ value: bottle.id, name: bottle.name })),
            { value: 'none', name: t('admin:noBottle') },
          ]}
          onChoose={(place) => {
            onGallery({ place });
          }}
        />
        <SearchField
          value={gallery.search}
          onChange={(search) => {
            onGallery({ search });
          }}
        />
        <Chips
          label={t('admin:occasion')}
          value={gallery.occasion}
          choices={[
            { value: 'all' as const, name: t('admin:filterAll') },
            ...(Object.keys(OCCASIONS) as Occasion[]).map((occasion) => ({
              value: occasion,
              name: t(`library:occasions.${occasion}`),
            })),
          ]}
          onChoose={(occasion) => {
            onGallery({ occasion });
          }}
        />
      </div>
      {shop.templatesError !== null && (
        <p role="alert" className="admin-error">
          {t('admin:templatesFailed', { details: shop.templatesError })}
        </p>
      )}
      {families === null && <p role="status">{t('admin:loadingTemplates')}</p>}
      {families !== null && shown.length === 0 && <p>{t('admin:galleryNone')}</p>}
      <div className={open ? 'admin-gallery-area admin-gallery-open' : 'admin-gallery-area'}>
        <ul className="admin-gallery" aria-labelledby={titleId}>
          {shown.map((family) => {
            const on = bottles.filter((bottle) => familyOn(family, bottle));
            const design = previewVersion(family, placeBottle)?.design ?? null;
            return (
              <li
                key={family.key}
                className={gallery.picked.includes(family.key) ? 'admin-card-picked' : undefined}
              >
                <button
                  type="button"
                  className="admin-card-picture"
                  id={`card-${family.key}`}
                  aria-label={t('admin:openTemplate', { name: family.name })}
                  aria-expanded={family.key === gallery.open}
                  onClick={() => {
                    onGallery({ open: family.key });
                  }}
                >
                  {design ? (
                    <PreviewInView design={design} px={CARD_PX} />
                  ) : (
                    <span className="admin-preview" />
                  )}
                </button>
                <label className="admin-check">
                  <input
                    type="checkbox"
                    checked={gallery.picked.includes(family.key)}
                    onChange={() => {
                      toggle(family.key);
                    }}
                  />
                  <strong>{family.name}</strong>
                </label>
                <p className={on.length > 0 ? 'admin-card-on' : 'editor-hint'}>
                  {on.map((bottle) => bottle.name).join(', ') || t('admin:noBottle')}
                </p>
              </li>
            );
          })}
        </ul>
        {open && (
          <TemplatePanel
            key={open.key}
            {...props}
            family={open}
            placeBottle={placeBottle}
            onOffer={(bottle) => {
              offer([open], bottle);
            }}
          />
        )}
      </div>
      {picked.length > 0 && (
        <div role="region" aria-label={t('admin:chosenTemplates')} className="admin-picked">
          <strong>{t('admin:chosen', { count: picked.length })}</strong>
          <span>{t('admin:offerOn')}</span>
          {bottles.map((bottle) => (
            <button
              key={bottle.id}
              type="button"
              aria-disabled={shop.busy}
              onClick={() => {
                offer(picked, bottle);
              }}
            >
              {bottle.name}
            </button>
          ))}
          <button
            type="button"
            className="admin-picked-clear"
            onClick={() => {
              onGallery({ picked: [] });
            }}
          >
            {t('admin:clear')}
          </button>
        </div>
      )}
    </section>
  );
}

/** One card, opened: large, with what it is or can be on each bottle. */
function TemplatePanel({
  family,
  placeBottle,
  shop,
  onGallery,
  onNew,
  onEdit,
  onOffer,
}: TemplatesPageProps & {
  family: TemplateFamily;
  placeBottle: AdminBottle | null;
  onOffer: (bottle: AdminBottle) => void;
}) {
  const t = useT();
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [copying, setCopying] = useState(false);
  const { bottles } = shop;
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const design = previewVersion(family, placeBottle)?.design ?? null;
  const inShop = family.versions.flatMap(({ shop: template, size }) =>
    template && size ? [{ template, size }] : [],
  );

  function edit(template: AdminTemplate, size: LabelSize) {
    const bottle = bottles.find((each) => each.templateIds.includes(template.id)) ?? bottles[0];
    if (bottle) onEdit(bottle, template, size);
  }

  /** The design for a bottle: laid out again if only the height differs. */
  function startFor(from: Design, bottle: AdminBottle): Design {
    const labelSize = labelSizeOf(bottle);
    return from.labelSize.widthMm === labelSize.widthMm
      ? recreated(from, { shape: bottle.shape, labelSize })
      : from;
  }

  return (
    <aside className="admin-family" aria-labelledby={titleId}>
      <div className="admin-page-head">
        <div>
          <h3 id={titleId} ref={heading} tabIndex={-1}>
            {family.name}
          </h3>
          {inShop.length === 0 && (
            <p className="editor-hint">{t(`library:occasions.${family.occasion}`)}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            onGallery({ open: null });
            document.getElementById(`card-${family.key}`)?.focus();
          }}
        >
          <WithIcon icon={<CrossIcon />}>{t('admin:close')}</WithIcon>
        </button>
      </div>
      {design ? (
        <DrawnPreview key={JSON.stringify(design.labelSize)} design={design} px={PANEL_PX} />
      ) : (
        <p className="admin-error">{t('admin:brokenTemplate')}</p>
      )}
      {inShop.length > 0 && (
        <OccasionField
          value={family.occasion}
          onChoose={(occasion) =>
            void shop.setOccasion(
              inShop.map(({ template }) => template.id),
              occasion,
              family.name,
            )
          }
        />
      )}
      <h4>{t('admin:bottles')}</h4>
      <ul className="admin-family-bottles">
        {bottles.map((bottle) => {
          const state = bottleState(family, bottle);
          const size = sizeText(labelSizeOf(bottle));
          const label = (action: string) => `${action}: ${bottle.name}`;
          return (
            <li key={bottle.id}>
              <div>
                <strong>{bottle.name}</strong>
                <p className={state.kind === 'offered' ? 'admin-card-on' : 'editor-hint'}>
                  {state.kind === 'offered' && t('admin:stateOffered', { size })}
                  {state.kind === 'ready' && t('admin:stateReady', { size })}
                  {(state.kind === 'recreate' || state.kind === 'adjust') &&
                    t('admin:stateMissing', { size })}
                  {state.kind === 'broken' && t('admin:stateBroken')}
                </p>
              </div>
              {state.kind === 'offered' && (
                <button
                  type="button"
                  aria-label={label(t('admin:takeOff'))}
                  aria-disabled={shop.busy}
                  onClick={() => void shop.takeOff(bottle, state.ids, family.name)}
                >
                  {t('admin:takeOff')}
                </button>
              )}
              {(state.kind === 'ready' || state.kind === 'recreate') && (
                <button
                  type="button"
                  className="export-primary"
                  aria-label={label(t(`admin:${state.kind === 'ready' ? 'offer' : 'recreateOne'}`))}
                  aria-disabled={shop.busy}
                  onClick={() => {
                    onOffer(bottle);
                  }}
                >
                  {t(`admin:${state.kind === 'ready' ? 'offer' : 'recreateOne'}`)}
                </button>
              )}
              {state.kind === 'adjust' && (
                <button
                  type="button"
                  aria-label={label(t('admin:adjust'))}
                  onClick={() => {
                    onNew(bottle, {
                      name: family.name,
                      design: state.from.design,
                      occasion: family.chosenOccasion,
                    });
                  }}
                >
                  {t('admin:adjust')}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="admin-actions">
        {inShop.map(({ template, size }) => (
          <button
            key={template.id}
            type="button"
            onClick={() => {
              edit(template, size);
            }}
          >
            <WithIcon icon={<EditIcon />}>
              {inShop.length === 1
                ? t('admin:editDesign')
                : t('admin:editDesignSize', { size: sizeText(size) })}
            </WithIcon>
          </button>
        ))}
        {design && (
          <button
            type="button"
            aria-expanded={copying}
            onClick={() => {
              setCopying(!copying);
            }}
          >
            <WithIcon icon={<CopyIcon />}>{t('admin:copyTemplate')}</WithIcon>
          </button>
        )}
      </div>
      {copying && design && (
        <BottleChoice
          label={t('admin:copyFor')}
          bottles={bottles}
          onChoose={(bottle) => {
            onNew(bottle, {
              name: t('admin:copyName', { name: family.name }),
              design: startFor(design, bottle),
              occasion: family.chosenOccasion,
            });
          }}
        />
      )}
    </aside>
  );
}

/** Under which occasion buyers find the template in step 1. Saved at once. */
function OccasionField({
  value,
  onChoose,
}: {
  value: Occasion;
  onChoose: (occasion: Occasion) => void;
}) {
  const t = useT();
  const id = useId();
  return (
    <div className="admin-occasion">
      <label htmlFor={id}>{t('admin:occasion')}</label>
      <select
        id={id}
        value={value}
        onChange={(event) => {
          onChoose(event.target.value as Occasion);
        }}
      >
        {(Object.keys(OCCASIONS) as Occasion[]).map((occasion) => (
          <option key={occasion} value={occasion}>
            {t(`library:occasions.${occasion}`)}
          </option>
        ))}
      </select>
    </div>
  );
}

/** A new template is made for a bottle: it sets the label's size. */
function BottleChoice({
  label,
  bottles,
  onChoose,
}: {
  label: string;
  bottles: readonly AdminBottle[];
  onChoose: (bottle: AdminBottle) => void;
}) {
  return (
    <div role="group" aria-label={label} className="admin-actions admin-choice">
      <span>{label}</span>
      {bottles.map((bottle) => (
        <button
          key={bottle.id}
          type="button"
          onClick={() => {
            onChoose(bottle);
          }}
        >
          {bottle.name} ({sizeText(labelSizeOf(bottle))})
        </button>
      ))}
    </div>
  );
}

function Chips<T extends string>({
  label,
  value,
  choices,
  onChoose,
}: {
  label: string;
  value: T;
  choices: readonly { value: T; name: string }[];
  onChoose: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="admin-chips">
      <span>{label}</span>
      {choices.map((choice) => (
        <button
          key={choice.value}
          type="button"
          aria-pressed={choice.value === value}
          onClick={() => {
            onChoose(choice.value);
          }}
        >
          {choice.name}
        </button>
      ))}
    </div>
  );
}

function SearchField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useT();
  return (
    <div className="admin-search">
      <SearchIcon />
      <input
        type="search"
        aria-label={t('admin:search')}
        placeholder={t('admin:search')}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </div>
  );
}

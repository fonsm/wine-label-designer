// "Recreate for another bottle" (docs/specs/admin.md): the chosen templates laid out again for a
// bottle's label height, original and new version side by side, each checked here. The shop owner
// looks at them, adjusts one in the designer, asks Claude instead or leaves one out, and then
// saves them all at once. The originals stay unchanged.
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import type { Design } from '../model/schema';
import type { Issue } from '../studio/check';
import type { AdminBottle } from './api';
import { bottleState, templateFamilies, type TemplateFamily } from './families';
import { useIdeasReady } from './ideasStatus';
import { issueLabelKey, sizeText } from './ideaReview';
import { labelSizeOf, libraryNameKey, type LibraryItem } from './library';
import { DrawnPreview } from './previews';
import { checkRecreated, pictureChange, recreated } from './recreate';
import type { TemplateStart } from './TemplatesPage';
import type { Shop } from './useShop';

interface RecreatePageProps {
  shop: Shop;
  bottle: AdminBottle;
  /** The chosen templates (TemplateFamily.key). */
  keys: readonly string[];
  onKeys: (keys: string[]) => void;
  onBack: () => void;
  /** Everything was saved and is offered on the bottle. */
  onSaved: () => void;
  /** Lay one out by hand: in the designer, as a new template of the bottle. */
  onAdjust: (start: TemplateStart) => void;
  onAskClaude: (name: string) => void;
}

interface Item {
  family: TemplateFamily;
  from: Design;
  /** Null for another label width: the app cannot lay that out by itself. */
  next: Design | null;
}

type Check = { issues: Issue[] } | { failed: true };

const PREVIEW_PX = 560;
/** Less than this is not worth a word (assumption, docs/specs/admin.md). */
const PICTURE_PERCENT = 10;

export default function RecreatePage({
  shop,
  bottle,
  keys,
  onKeys,
  onBack,
  onSaved,
  onAdjust,
  onAskClaude,
}: RecreatePageProps) {
  const t = useT();
  const titleId = useId();
  const ideasReady = useIdeasReady();
  const { templates } = shop;
  const { shape } = bottle;
  const size = labelSizeOf(bottle);
  const { items, ready } = useMemo(() => {
    const families = templateFamilies(templates ?? [], (id) => t(libraryNameKey(id)));
    const chosen = keys.flatMap((key) => families.find((family) => family.key === key) ?? []);
    const items: Item[] = [];
    const ready: LibraryItem[] = [];
    for (const family of chosen) {
      // One that was adjusted or saved meanwhile is on the bottle: no longer to do.
      const state = bottleState(family, bottle);
      if (state.kind === 'recreate' || state.kind === 'adjust') {
        const from = state.from.design;
        const next =
          state.kind === 'recreate'
            ? recreated(from, { shape, labelSize: labelSizeOf(bottle) })
            : null;
        items.push({ family, from, next });
      } else if (state.kind === 'ready' && state.version.design) {
        const design = { ...state.version.design, bottleId: shape };
        const { chosenOccasion: occasion } = family;
        ready.push({ name: family.name, design, template: state.version.shop, occasion });
      }
    }
    return { items, ready };
  }, [templates, keys, bottle, shape, t]);
  const checks = useChecks(items);
  const toSave: LibraryItem[] = [
    ...items.flatMap(({ family, next }) =>
      next ? [{ name: family.name, design: next, occasion: family.chosenOccasion }] : [],
    ),
    ...ready,
  ];

  return (
    <section className="admin-page" aria-labelledby={titleId}>
      <button type="button" className="admin-back" onClick={onBack}>
        ← {t('admin:backToTemplates')}
      </button>
      <h2 id={titleId}>{t('admin:reviewTitle', { bottle: bottle.name })}</h2>
      <p className="admin-review-intro">{t('admin:reviewIntro', { size: sizeText(size) })}</p>
      {items.length === 0 && <p>{t('admin:reviewNone')}</p>}
      <ul className="admin-review" aria-labelledby={titleId}>
        {items.map(({ family, from, next }) => (
          <li key={family.key}>
            <h3>{family.name}</h3>
            <div className="admin-review-pair">
              <figure>
                <DrawnPreview design={from} px={PREVIEW_PX} />
                <figcaption>
                  {t('admin:reviewOriginal', { size: sizeText(from.labelSize) })}
                </figcaption>
              </figure>
              {next && (
                <figure>
                  <DrawnPreview design={next} px={PREVIEW_PX} />
                  <figcaption>
                    <strong>{t('admin:reviewNew', { size: sizeText(next.labelSize) })}</strong>
                  </figcaption>
                </figure>
              )}
            </div>
            {next ? (
              <CheckNote check={checks[family.key]} change={pictureChange(from, next)} />
            ) : (
              <p className="admin-warning">{t('admin:reviewWidth')}</p>
            )}
            <div className="admin-actions">
              <button
                type="button"
                aria-label={`${t('admin:adjust')}: ${family.name}`}
                onClick={() => {
                  onAdjust({
                    name: family.name,
                    design: next ?? from,
                    occasion: family.chosenOccasion,
                  });
                }}
              >
                {t('admin:adjust')}
              </button>
              {ideasReady && bottle.labelSize && (
                <button
                  type="button"
                  aria-label={`${t('admin:askClaude')}: ${family.name}`}
                  onClick={() => {
                    onAskClaude(family.name);
                  }}
                >
                  {t('admin:askClaude')}
                </button>
              )}
              <button
                type="button"
                aria-label={`${t('admin:leaveOut')}: ${family.name}`}
                onClick={() => {
                  onKeys(keys.filter((key) => key !== family.key));
                }}
              >
                {t('admin:leaveOut')}
              </button>
            </div>
          </li>
        ))}
      </ul>
      {ready.length > 0 && (
        <p>
          {t('admin:reviewReady', {
            count: ready.length,
            names: ready.map((item) => item.name).join(', '),
          })}
        </p>
      )}
      {toSave.length > 0 && (
        <div className="admin-actions admin-review-save">
          <button
            type="button"
            className="export-primary"
            aria-disabled={shop.busy}
            onClick={() =>
              void shop.offer(bottle, toSave).then((done) => {
                if (done) onSaved();
              })
            }
          >
            {shop.busy
              ? t('admin:saving')
              : t('admin:reviewSave', { count: toSave.length, bottle: bottle.name })}
          </button>
        </div>
      )}
    </section>
  );
}

/** Checks the new layouts, one after the other, each only once. */
function useChecks(items: readonly Item[]): Record<string, Check> {
  const [checks, setChecks] = useState<Record<string, Check>>({});
  const done = useRef(new Set<string>());
  useEffect(() => {
    const run = { active: true };
    void (async () => {
      for (const { family, from, next } of items) {
        if (!next || done.current.has(family.key)) continue;
        const check: Check = await checkRecreated(from, next).then(
          (issues) => ({ issues }),
          () => ({ failed: true }),
        );
        if (!run.active) return;
        done.current.add(family.key);
        setChecks((current) => ({ ...current, [family.key]: check }));
      }
    })();
    return () => {
      run.active = false;
    };
  }, [items]);
  return checks;
}

function CheckNote({ check, change }: { check: Check | undefined; change: number }) {
  const t = useT();
  const stretched = Math.abs(change) >= PICTURE_PERCENT;
  if (!check) return <p className="editor-hint">{t('admin:ideaChecking')}</p>;
  if ('failed' in check) return <p className="admin-warning">{t('admin:reviewUnchecked')}</p>;
  const problems = [...new Set(check.issues.map((issue) => issueLabelKey(issue.code)))];
  if (problems.length === 0 && !stretched)
    return <p className="admin-card-on">{t('admin:reviewPassed')}</p>;
  return (
    <div className="admin-warning">
      <p>{t('admin:reviewLook')}</p>
      <ul>
        {problems.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
        {stretched && (
          <li>
            {t(change < 0 ? 'admin:reviewLower' : 'admin:reviewHigher', {
              percent: Math.abs(change),
            })}
          </li>
        )}
      </ul>
    </div>
  );
}

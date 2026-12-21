// The shop's bottles and label templates, shared by the admin page's tabs, and the changes the
// shop owner makes to what a bottle offers. Everything is saved in the shop at once; the message
// says what happened.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/I18nContext';
import type { Occasion } from '../templates/occasions';
import {
  listAllTemplates,
  listBottles,
  loadTemplates,
  saveFailureText,
  saveOccasion,
  setBottleTemplates,
  type AdminBottle,
  type AdminTemplate,
  type TemplateKind,
} from './api';
import { errorText } from './errorText';
import type { LibraryItem } from './library';

/** The theme block lists at most this many templates of a bottle (docs/specs/admin.md). */
export const SHOP_LIST_LIMIT = 250;

export type BottlesState =
  | { kind: 'loading' }
  | { kind: 'ready'; bottles: AdminBottle[] }
  | { kind: 'failed'; details: string };

export type ShopMessage = { kind: 'done' | 'failed'; text: string };

/** The bottle with its new list of templates of a kind. */
export function withTemplateIds(
  bottle: AdminBottle,
  kind: TemplateKind,
  ids: string[],
): AdminBottle {
  if (kind === 'label') return { ...bottle, templateIds: ids };
  if (kind === 'collar') return { ...bottle, collarTemplateIds: ids };
  return { ...bottle, fullCover: { size: bottle.fullCover?.size ?? null, templateIds: ids } };
}

export function useShop() {
  const t = useT();
  const [state, setState] = useState<BottlesState>({ kind: 'loading' });
  /** The shop's label templates; null while loading. */
  const [templates, setTemplates] = useState<AdminTemplate[] | null>(null);
  const [templatesError, setTemplatesError] = useState<string | null>(null);
  const [message, setMessage] = useState<ShopMessage | null>(null);
  const [saving, setSaving] = useState(false);
  /** Reading the templates again: until then, what is offered could be out of date. */
  const [reading, setReading] = useState(false);
  const busy = saving || reading;
  // Made here while the shop was asked: its answer may not have them yet.
  const madeSince = useRef<AdminTemplate[]>([]);

  const loadLabelTemplates = useCallback(async (bottles: readonly AdminBottle[]) => {
    madeSince.current = [];
    try {
      const listed = await listAllTemplates();
      const known = new Set(listed.map((template) => template.id));
      const missing = [...new Set(bottles.flatMap((bottle) => bottle.templateIds))].filter(
        (id) => !known.has(id),
      );
      const all = [...listed, ...(await loadTemplates(missing))];
      const ids = new Set(all.map((template) => template.id));
      setTemplates([...all, ...madeSince.current.filter((template) => !ids.has(template.id))]);
      setTemplatesError(null);
    } catch (error) {
      setTemplates((current) => current ?? []);
      setTemplatesError(errorText(error));
    }
  }, []);

  useEffect(() => {
    let active = true;
    listBottles()
      .then((bottles) => {
        if (!active) return;
        setState({ kind: 'ready', bottles });
        void loadLabelTemplates(bottles);
      })
      .catch((error: unknown) => {
        if (active) setState({ kind: 'failed', details: errorText(error) });
      });
    return () => {
      active = false;
    };
  }, [loadLabelTemplates]);

  const bottles = state.kind === 'ready' ? state.bottles : [];

  /** Keeps a bottle's list of templates of a kind in step with the shop after a change. */
  function setTemplateIds(bottleId: string, kind: TemplateKind, ids: string[]) {
    setState((current) =>
      current.kind === 'ready'
        ? {
            ...current,
            bottles: current.bottles.map((bottle) =>
              bottle.id === bottleId ? withTemplateIds(bottle, kind, ids) : bottle,
            ),
          }
        : current,
    );
  }

  /** One change at a time: each sends the bottle's whole list. False if it did not work. */
  async function change(run: () => Promise<ShopMessage | null>): Promise<boolean> {
    if (busy) return false;
    setSaving(true);
    try {
      const said = await run();
      setMessage(said);
      return said?.kind !== 'failed';
    } catch (error) {
      setMessage({ kind: 'failed', text: saveFailureText(t, error, 'label') });
      return false;
    } finally {
      setSaving(false);
    }
  }

  /** Offers templates on a bottle, after its others; ones the shop does not have are created. */
  const offer = (bottle: AdminBottle, items: readonly LibraryItem[]) =>
    change(async () => {
      const { addFromLibrary } = await import('./library');
      let result;
      try {
        result = await addFromLibrary(bottle, items);
      } catch (error) {
        // Created, but not on the bottle: shown with the templates, so nothing is lost.
        void loadLabelTemplates(bottles);
        throw error;
      }
      const { added, ids, failed } = result;
      madeSince.current.push(...added);
      setTemplates((current) => {
        const known = new Set(current?.map((template) => template.id));
        return [...(current ?? []), ...added.filter((template) => !known.has(template.id))];
      });
      setTemplateIds(bottle.id, 'label', ids);
      if (failed !== null) return { kind: 'failed', text: saveFailureText(t, failed, 'label') };
      const [first, ...rest] = added;
      return {
        kind: 'done',
        text: !first
          ? t('admin:offeredAlready', { bottle: bottle.name })
          : rest.length === 0
            ? t('admin:offeredOne', { name: first.name, bottle: bottle.name })
            : t('admin:offeredMany', { count: added.length, bottle: bottle.name }),
      };
    });

  /** Takes templates off a bottle; they stay in the shop. */
  const takeOff = (bottle: AdminBottle, ids: readonly string[], name: string) =>
    change(async () => {
      const remaining = bottle.templateIds.filter((id) => !ids.includes(id));
      await setBottleTemplates(bottle.id, remaining);
      setTemplateIds(bottle.id, 'label', remaining);
      return { kind: 'done', text: t('admin:takenOff', { name, bottle: bottle.name }) };
    });

  /** Sets the occasion of a template: of all its entries, one for each label size. */
  const setOccasion = (ids: readonly string[], occasion: Occasion, name: string) =>
    change(async () => {
      for (const id of ids) {
        try {
          await saveOccasion(id, occasion);
        } catch (error) {
          const text = t('admin:occasionFailed', { details: errorText(error) });
          return { kind: 'failed', text };
        }
        setTemplates(
          (current) =>
            current?.map((template) =>
              template.id === id ? { ...template, occasion } : template,
            ) ?? null,
        );
      }
      const text = t('admin:occasionSaved', {
        name,
        occasion: t(`templates:occasions.${occasion}`),
      });
      return { kind: 'done', text };
    });

  /** Saves a new order of the bottle's templates; `text`: what to say then. */
  const reorder = (bottle: AdminBottle, ids: readonly string[], text?: string) =>
    change(async () => {
      if (ids === bottle.templateIds) return null;
      await setBottleTemplates(bottle.id, ids);
      setTemplateIds(bottle.id, 'label', [...ids]);
      return text === undefined ? null : { kind: 'done', text };
    });

  return {
    state,
    bottles,
    templates,
    templatesError,
    message,
    busy,
    say: setMessage,
    setTemplateIds,
    /** Reads the label templates again (after the designer or an approved idea). */
    refresh: () => {
      setReading(true);
      void loadLabelTemplates(bottles).finally(() => {
        setReading(false);
      });
    },
    offer,
    takeOff,
    setOccasion,
    reorder,
  };
}

export type Shop = ReturnType<typeof useShop>;

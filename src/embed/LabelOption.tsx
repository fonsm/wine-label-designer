// The personalised label on a shop's product page (AGENTS.md, "Order upload"). Picking
// "Personalised label" in the theme's own variant picker opens the designer in a popup, as
// does "Design label" in this block; "Save label" there attaches the PDF to the theme's product
// form (themeForm.ts). Closing the popup without a saved label goes back to the original label.
// The shop places the block directly below the variant picker, so "Edit label" is next to it.
// The design and the saved label stay in memory until the page is reloaded.
import { Suspense, lazy, useEffect, useId, useRef, useState } from 'react';
import type { Language } from '../i18n/core';
import type { Design } from '../model/schema';
import { labelKindOf, type LabelKind } from '../model/labelKind';
import { LazyBottlePreview } from '../preview/LazyBottlePreview';
import { useT } from '../i18n/context';
import './label.css';
import { ROOT_CLASS } from './shadowCss';
import type { EmbedInput } from './blockConfig';
import type { Paper } from './paper';
import type { SavedFullCover, SavedLabel } from './SaveLabelPanel';
import { choiceOfKind, type ThemeForm, type ThemeFormState } from './themeForm';

/** The designer, as its own file: the product page loads only this block (main.tsx). */
const loadDesigner = () => import('./Designer');
const Designer = lazy(loadDesigner);

/** Loads the designer once the page is idle, so it is usually there before it is opened. */
function loadDesignerWhenIdle(): void {
  const load = () => void loadDesigner();
  if ('requestIdleCallback' in window) window.requestIdleCallback(load, { timeout: 5000 });
  else setTimeout(load, 2000);
}

interface LabelOptionProps {
  themeForm: ThemeForm;
  language: Language;
  /** What the shop page wrote, for the designer's own settings (bottle, templates…). */
  input: EmbedInput;
}

export function LabelOption({ themeForm, language, input }: LabelOptionProps) {
  const t = useT();
  const noticeId = useId();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<ThemeFormState>(() => themeForm.state());
  const [refused, setRefused] = useState(false);
  // The designer is created on the first opening, then kept (with the design) while closed.
  const [opened, setOpened] = useState(false);
  // What the popup designs: the personalised label or the full cover (its variant's kind).
  const [kind, setKind] = useState<LabelKind>('label');
  // The saved label, for the small preview next to "Edit label".
  const [saved, setSaved] = useState<{
    design: Design;
    paper: Paper;
    fullCover: SavedFullCover | null;
  } | null>(null);
  // Counts the popup's openings and closings. A save that finishes after the popup was closed
  // (the PDF takes a moment) belongs to an earlier opening and is dropped: closing cancels it.
  const currentOpening = useRef(0);
  const editButton = useRef<HTMLButtonElement>(null);
  // Set by a save: "Design label", which had the focus, is gone once the label is saved.
  const focusEdit = useRef(false);

  useEffect(loadDesignerWhenIdle, []);

  // For the designer: how often a label was saved (it then opens again at step 2).
  const [saves, setSaves] = useState(0);

  // "Use this design" (linkedDesign.ts): a design from the buyer's own list, loaded once.
  const [linked, setLinked] = useState<
    { kind: 'none' } | { kind: 'ready'; design: Design; order: string } | { kind: 'failed' }
  >({ kind: 'none' });
  // The design handed to the popup: a new object each time "Use your design" is clicked.
  const [linkedDesign, setLinkedDesign] = useState<Design | null>(null);
  useEffect(() => {
    // Only with a design in the address and a list on the page: then its code is loaded too
    // (it checks designs like "Open design", too large for the product page's first load).
    const listJson = input.myDesignsJson ?? null;
    if (!listJson || !new URLSearchParams(window.location.search).has('design')) return;
    const run = { active: true };
    // A function, so the check is made again after each wait.
    const ended = () => !run.active;
    void (async () => {
      const { fetchLinkedDesign, findLinkedDesign, linkedDesignId } =
        await import('./linkedDesign');
      const link = findLinkedDesign(
        linkedDesignId(window.location.search),
        listJson,
        window.location.href,
      );
      if (!link || ended()) return;
      // A full cover only for a product that has one (the popup checks its details too).
      const kinds: LabelKind[] = input.fullCoverValue?.trim() ? ['label', 'fullCover'] : ['label'];
      const result = await fetchLinkedDesign(link, fetch, kinds);
      if (ended()) return;
      if (result.ok) setLinked({ kind: 'ready', design: result.design, order: link.order });
      else {
        console.warn('Wine Label Designer: the design in the link could not be loaded.');
        setLinked({ kind: 'failed' });
      }
    })();
    return () => {
      run.active = false;
    };
  }, [input]);

  function open(wanted: LabelKind) {
    void loadDesigner();
    setKind(wanted);
    setOpened(true);
    if (dialog.current && !dialog.current.open) {
      currentOpening.current += 1;
      dialog.current.showModal();
    }
  }

  useEffect(() => {
    const stops = [
      themeForm.subscribe((next) => {
        setState(next);
        if (next.saved || !next.personalised) setRefused(false);
      }),
      themeForm.onRefused(() => {
        setRefused(true);
      }),
      themeForm.onPicked((choice) => {
        if (choice === 'original') return;
        const picked: LabelKind = choice === 'fullCover' ? 'fullCover' : 'label';
        // Opens unless a label of this kind is saved (the theme changes the variant later).
        if (themeForm.savedKind() !== picked) open(picked);
      }),
      themeForm.start(),
    ];
    return () => {
      for (const stop of stops) stop();
    };
  }, [themeForm]);

  const labelReady = state.personalised && state.saved;

  useEffect(() => {
    if (labelReady && focusEdit.current) editButton.current?.focus();
    focusEdit.current = false;
  }, [labelReady]);

  /** "Design label": the label of the variant chosen, the personalised label by default. */
  function design(wanted: LabelKind = themeForm.state().kind ?? 'label') {
    open(wanted);
    themeForm.choose(choiceOfKind(wanted));
  }

  function continueLinkedDesign(loaded: Design) {
    setLinkedDesign({ ...loaded });
    design(labelKindOf(loaded));
  }

  /** Called when "Save label" is clicked: the save counts only for this opening of the popup. */
  function startSave() {
    const forOpening = currentOpening.current;
    return (label: SavedLabel) => {
      if (forOpening !== currentOpening.current || !dialog.current?.open) return;
      save(label);
    };
  }

  function save({ pdf, design, designFile, paper, fullCover = null }: SavedLabel) {
    // Only the first save: later, "Edit label" opened the popup and gets the focus back.
    focusEdit.current = !themeForm.state().saved;
    setSaved({ design, paper, fullCover });
    setSaves((count) => count + 1);
    themeForm.setPaper(paper);
    const savedKind = labelKindOf(design);
    themeForm.setDesign({
      file: designFile,
      designId: design.designId,
      templateId: design.templateId,
      labelKind: savedKind,
    });
    themeForm.setPdf(pdf);
    themeForm.choose(choiceOfKind(savedKind));
    dialog.current?.close();
  }

  /** Closed without a saved label: back to the original label, so the price is right again. */
  function closed() {
    // Any save still running belongs to this opening, which has now ended.
    currentOpening.current += 1;
    // The kind the popup was open for, not the form's variant: the theme may not have changed it
    // yet when the popup is closed right after a pick.
    if (themeForm.savedKind() !== kind) themeForm.choose('original');
  }

  return (
    <div className="label-option">
      {labelReady ? (
        <div className="label-option-ready">
          {saved && (
            <LazyBottlePreview
              design={saved.design}
              paper={saved.paper}
              small
              fullCover={
                saved.fullCover && { layout: saved.fullCover.layout, cover: saved.fullCover.offer }
              }
            />
          )}
          <div className="label-option-actions">
            <p className="label-option-saved" role="status">
              {t('export:label.saved')}
            </p>
            <button
              ref={editButton}
              type="button"
              className="label-option-button"
              onClick={() => {
                open(state.kind ?? kind);
              }}
            >
              {t('export:label.edit')}
            </button>
          </div>
        </div>
      ) : (
        <>
          <p id={noticeId} className="label-option-notice">
            {t('export:label.notice')}
          </p>
          {linked.kind === 'ready' ? (
            <button
              type="button"
              className="label-option-button"
              aria-describedby={noticeId}
              onClick={() => {
                continueLinkedDesign(linked.design);
              }}
            >
              {t('export:label.useDesign', { order: linked.order })}
            </button>
          ) : (
            <button
              type="button"
              className="label-option-button"
              aria-describedby={noticeId}
              onClick={() => {
                design();
              }}
            >
              {t('export:label.design')}
            </button>
          )}
          {linked.kind === 'failed' && (
            <p role="alert" className="label-option-alert">
              {t('export:label.useDesignFailed')}
            </p>
          )}
        </>
      )}
      {refused && (
        <p role="alert" className="label-option-alert">
          {t('export:label.required')}
        </p>
      )}
      <dialog ref={dialog} className="label-dialog" aria-labelledby={titleId} onClose={closed}>
        <div className="label-dialog-header">
          <h2 id={titleId}>{t('export:label.dialogTitle')}</h2>
          <button
            type="button"
            className="label-dialog-close"
            onClick={() => dialog.current?.close()}
          >
            {t('export:label.close')}
          </button>
        </div>
        {opened && (
          // Its own root: the app's layout follows the popup's width, not the product column's.
          <div className="label-dialog-body">
            <div className={ROOT_CLASS}>
              <Suspense
                fallback={
                  <p className="label-dialog-loading" role="status">
                    {t('export:label.loading')}
                  </p>
                }
              >
                <Designer
                  input={input}
                  language={language}
                  labelSave={{ start: startSave }}
                  saves={saves}
                  linkedDesign={linkedDesign}
                  labelKind={kind}
                />
              </Suspense>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}

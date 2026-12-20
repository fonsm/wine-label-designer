// The shop popup's three steps (decided by the project owner, 2026-12-04): 1. pick a template,
// 2. create the label (the editor), 3. finish it (collar label, saving). Only in the popup: the
// workshop and the admin's template editor keep the plain editor. The label lives here, across
// the steps; any step already reached can be opened again.
import { useEffect, useId, useRef, useState } from 'react';
import { BackOfBottle } from '../fullCover/BackOfBottle';
import { asFullCover } from '../fullCover/design';
import type { FullCoverOffer } from '../fullCover/offer';
import { PanelBeside, panelBesideWidthMm } from '../fullCover/PanelBeside';
import type { PanelLayout } from '../fullCover/panelLayout';
import { CollarPanel } from '../editor/CollarPanel';
import { CollarChoice } from './CollarChoice';
import type { ShopCollarTemplate } from './config';
import { Editor } from '../editor/Editor';
import { resizeLabel } from '../editor/operations';
import { useEditorState, type EditorDispatch } from '../editor/useEditorState';
import { useT } from '../i18n/I18nContext';
import { newDesignId, withDesignId } from '../model/designId';
import { DEFAULT_TEMPLATE_ID, createEmptyDesign, type Design } from '../model/schema';
import { BLEED_MM, type LabelSize } from '../print/geometry';
import { LazyBottlePreview } from '../preview/LazyBottlePreview';
import { activeTemplates, bottleShape, defaultBottleId, type Template } from '../templates/catalog';
import { TemplateThumbnail } from '../templates/GalleryPanel';
import { occasionsIn, type Occasion } from '../templates/occasions';
import { DEFAULT_PAPER, PAPERS, type Paper } from './paper';
import { SaveLabelPanel, type LabelSave } from './SaveLabelPanel';
import './steps.css';
import { collarSheet } from '../collar/sheet';
import { sealPhotoUrl } from '../collar/seal';
import type { StyleSources } from '../styles/runner';

type Step = 1 | 2 | 3;

/** The full cover the popup designs (docs/specs/full-cover-label.md), checked and laid out. */
export interface PopupFullCover {
  offer: FullCoverOffer;
  /** The fixed panel's layout with the product's details (it fits: checked before). */
  layout: PanelLayout;
  /** The bottle's full-cover templates, fitted to the design area. */
  templates: readonly Template[];
}

const STEP_KEYS = { 1: 'template', 2: 'design', 3: 'finish' } as const;
const STEP_TITLES = { 1: 'pickTitle', 2: 'designTitle', 3: 'finishTitle' } as const;

interface PopupStepsProps {
  /** The product's bottle. */
  initialBottleId?: string;
  labelSave: LabelSave;
  /** The shop offers the collar label for this bottle. */
  collarAllowed: boolean;
  /** The bottle's collar templates; without any, the automatic collar label. */
  collarTemplates?: readonly ShopCollarTemplate[];
  /** The bottle's label size. */
  labelSize: LabelSize;
  /** Counts the saved labels: after a save, the popup opens again at step 2 ("Edit label"). */
  saves: number;
  /** A design from "My label designs" ("Use this design"): opened at step 2. */
  linkedDesign?: Design | null;
  /** The photo styles' files in the shop's Files, when the shop offers them; else none. */
  styleSources?: StyleSources | null;
  /**
   * The full cover: then `labelSize` is its design area, step 1 offers its templates, and the
   * panel is shown locked next to the canvas. None: the personalised label.
   */
  fullCover?: PopupFullCover | null;
}

export function PopupSteps({
  initialBottleId,
  labelSave,
  collarAllowed,
  collarTemplates = [],
  labelSize,
  saves,
  linkedDesign = null,
  styleSources = null,
  fullCover = null,
}: PopupStepsProps) {
  // The place below the step for the editor's toolbar and blocks on phones (steps.css).
  const [dock, setDock] = useState<HTMLDivElement | null>(null);
  const t = useT();
  /** A full cover's design area knows its kind and panel colour; a label stays as it is. */
  const ofKind = (each: Design) => (fullCover ? asFullCover(each) : each);
  // Every design started here gets its own ID (one ID per design, src/model/designId.ts).
  const [state, dispatch] = useEditorState(
    ofKind({
      ...createEmptyDesign(),
      designId: newDesignId(),
      bottleId: initialBottleId ?? defaultBottleId(),
      labelSize,
    }),
  );
  const design = state.history.present;
  const [step, setStep] = useState<Step>(1);
  const [reached, setReached] = useState<Step>(1);
  const [paper, setPaper] = useState<Paper>(DEFAULT_PAPER);
  const heading = useRef<HTMLHeadingElement>(null);
  /** Step 1 shows only this occasion's templates; null for all. Kept while the popup is open. */
  const [occasion, setOccasion] = useState<Occasion | null>(null);
  // Step 1's templates: the full cover's (and its empty design area), or the bottle's labels.
  const [templates] = useState<readonly Template[]>(() =>
    fullCover
      ? [
          {
            id: DEFAULT_TEMPLATE_ID,
            name: t('export:fullCover.emptyTemplate'),
            design: { ...createEmptyDesign(), labelSize },
          },
          ...fullCover.templates,
        ]
      : activeTemplates(),
  );
  const occasions = occasionsIn(templates);
  const backRef = useRef<HTMLElement>(null);
  const previewCover = fullCover && { layout: fullCover.layout, cover: fullCover.offer };

  function go(next: Step) {
    setStep(next);
    setReached((current) => (next > current ? next : current));
  }

  // A new step starts at its title, for keyboards and screen readers.
  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  // "Edit label": a saved label opens again where it is changed. Set while the popup closes
  // after the save, so it never shows the last step first (React's way to follow a prop).
  const [seenSaves, setSeenSaves] = useState(saves);
  if (saves !== seenSaves) {
    setSeenSaves(saves);
    go(2);
  }

  /** An ordered design ("Use this design"): the shop's bottle and label size stay, and so does its ID. */
  function load(loaded: Design) {
    const kept = { ...withDesignId(loaded), bottleId: design.bottleId };
    dispatch({ type: 'load', design: ofKind(resizeLabel(kept, labelSize)) });
    go(2);
  }

  // "Use this design": the design the block loaded, each time it is asked for (same way).
  const [seenLinked, setSeenLinked] = useState<Design | null>(null);
  if (linkedDesign !== seenLinked) {
    setSeenLinked(linkedDesign);
    if (linkedDesign) load(linkedDesign);
  }

  return (
    <section className="app-embedded popup-steps" aria-label={t('app:title')}>
      {/* The step scrolls on its own; "Back" and "Next" stay below it (label.css). */}
      <div className="steps-body">
        <nav className="steps-nav" aria-label={t('export:steps.label')}>
          <ol>
            {([1, 2, 3] as const).map((each) => (
              <li key={each}>
                <button
                  type="button"
                  aria-current={step === each ? 'step' : undefined}
                  disabled={each > reached}
                  onClick={() => {
                    go(each);
                  }}
                >
                  <span className="steps-number" aria-hidden>
                    {each}
                  </span>
                  <span className="steps-text">{t(`export:steps.${STEP_KEYS[each]}`)}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <h2 ref={heading} tabIndex={-1} className="steps-title">
          {t(`export:steps.${STEP_TITLES[step]}`)}
        </h2>

        {step === 1 && (
          <div className="steps-pick">
            {occasions.length > 0 && (
              <div className="steps-occasions" role="group" aria-label={t('templates:occasion')}>
                {[null, ...occasions].map((each) => (
                  <button
                    key={each ?? 'all'}
                    type="button"
                    aria-pressed={each === occasion}
                    onClick={() => {
                      setOccasion(each);
                    }}
                  >
                    {t(each ? `templates:occasions.${each}` : 'templates:occasionAll')}
                  </button>
                ))}
              </div>
            )}
            <div className="steps-templates" role="group" aria-label={t('templates:templates')}>
              {templates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  className="gallery-item"
                  // Only hidden, so a picture already drawn stays; the empty label has no occasion.
                  hidden={
                    occasion !== null &&
                    template.occasion !== undefined &&
                    template.occasion !== occasion
                  }
                  aria-pressed={design.templateId === template.id}
                  onClick={() => {
                    dispatch({
                      type: 'applyTemplate',
                      design: ofKind(resizeLabel(structuredClone(template.design), labelSize)),
                      designId: newDesignId(),
                    });
                    go(2);
                  }}
                >
                  <TemplateThumbnail template={template} />
                  {/* A shop's template carries its own name (plain text from the shop). */}
                  <span>{template.name ?? t(`templates:templateNames.${template.id}`)}</span>
                </button>
              ))}
            </div>
            <p className="editor-hint">{t('export:steps.pickHint')}</p>
          </div>
        )}

        {step === 2 && (
          <Editor
            state={state}
            dispatch={dispatch}
            fixedBottle
            fixedLabelSize={labelSize}
            collarAllowed={false}
            labelSave={null}
            printDownload={false}
            templates={false}
            designFiles={false}
            styleSources={styleSources}
            preview={<LazyBottlePreview design={design} fullCover={previewCover} />}
            dock={dock}
            beside={
              fullCover && {
                widthMm: panelBesideWidthMm(fullCover.layout, BLEED_MM),
                node: (
                  <PanelBeside
                    layout={fullCover.layout}
                    panelColor={design.fullCover?.panelColor ?? '#ffffff'}
                    overlapMm={fullCover.offer.overlapMm}
                    bleedMm={BLEED_MM}
                    onOpen={() => {
                      backRef.current?.scrollIntoView({ block: 'nearest' });
                      backRef.current?.focus();
                    }}
                  />
                ),
              }
            }
            panelTop={
              fullCover && (
                <BackOfBottle
                  ref={backRef}
                  design={design}
                  onColor={(color, merge) => {
                    dispatch({ type: 'setPanelColor', color, merge });
                  }}
                />
              )
            }
          />
        )}

        {step === 3 && (
          <FinishStep
            design={design}
            dispatch={dispatch}
            collarAllowed={collarAllowed}
            collarTemplates={collarTemplates}
            labelSave={labelSave}
            paper={paper}
            onPaper={setPaper}
            fullCover={fullCover}
          />
        )}
      </div>

      {/* On phones, the editor's toolbar and open block (Editor.tsx, `dock`): below the step,
          above its buttons, never over the label. */}
      <div ref={setDock} className="steps-dock" />

      <div className="steps-actions">
        {step > 1 && (
          <button
            type="button"
            onClick={() => {
              go((step - 1) as Step);
            }}
          >
            {t('export:steps.back')}
          </button>
        )}
        {step < 3 && (
          <button
            type="button"
            className="export-primary"
            onClick={() => {
              go((step + 1) as Step);
            }}
          >
            {t('export:steps.next')}
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Step 3: the bottle as it will look, then the paper, the collar label (if the shop offers it)
 * and saving.
 */
function FinishStep({
  design,
  dispatch,
  collarAllowed,
  collarTemplates,
  labelSave,
  paper,
  onPaper,
  fullCover,
}: {
  design: Design;
  dispatch: EditorDispatch;
  collarAllowed: boolean;
  collarTemplates: readonly ShopCollarTemplate[];
  labelSave: LabelSave;
  paper: Paper;
  onPaper: (paper: Paper) => void;
  fullCover: PopupFullCover | null;
}) {
  const previewCover = fullCover && { layout: fullCover.layout, cover: fullCover.offer };
  return (
    <div className="steps-finish">
      {/* The bottle first: the paper's hint points to it (on phones it was screens below). */}
      <div className="steps-finish-preview">
        <LazyBottlePreview design={design} paper={paper} fullCover={previewCover} />
      </div>
      <div className="steps-finish-panel">
        <PaperPanel paper={paper} onChange={onPaper} />
        {collarAllowed && bottleShape(design.bottleId).collar && collarTemplates.length > 0 && (
          <CollarChoice
            collar={design.collar}
            templates={collarTemplates}
            dispatch={dispatch}
            sheet={collarSheet(bottleShape(design.bottleId))}
            sealPhotoUrl={sealPhotoUrl(design)}
          />
        )}
        {collarAllowed && bottleShape(design.bottleId).collar && collarTemplates.length === 0 && (
          <CollarPanel
            collar={design.collar}
            onSwitch={(enabled) => {
              dispatch({ type: 'switchCollar', enabled });
            }}
            onChange={(patch, merge) => {
              dispatch({ type: 'setCollar', patch, merge });
            }}
          />
        )}
        <SaveLabelPanel
          design={design}
          save={labelSave}
          paper={paper}
          fullCover={fullCover && { offer: fullCover.offer, layout: fullCover.layout }}
        />
      </div>
    </div>
  );
}

/** The label's paper: matt or glossy (no extra charge), sent with the order as "Papier". */
function PaperPanel({ paper, onChange }: { paper: Paper; onChange: (paper: Paper) => void }) {
  const t = useT();
  const hintId = useId();
  return (
    <fieldset className="editor-section steps-paper" aria-describedby={hintId}>
      <legend>{t('export:paper.title')}</legend>
      <div className="steps-paper-choices">
        {PAPERS.map((each) => (
          <label key={each}>
            <input
              type="radio"
              name="paper"
              value={each}
              checked={paper === each}
              onChange={() => {
                onChange(each);
              }}
            />
            {t(`export:paper.${each}`)}
          </label>
        ))}
      </div>
      <p id={hintId} className="editor-hint">
        {t('export:paper.hint')}
      </p>
    </fieldset>
  );
}

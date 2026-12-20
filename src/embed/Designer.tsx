// The designer in the product page's popup, loaded as its own file: when the browser is idle
// after the page has loaded, or at the latest when the shopper opens the popup (LabelOption.tsx).
// The product page itself loads only the block (main.tsx, blockConfig.ts).
import { useEffect, useState } from 'react';
import { labelKindOf, type Design, type LabelKind } from '../model/schema';
import { preparePanel } from '../fullCover/preparePanel';
import type { PanelLayout } from '../fullCover/panelLayout';
import { useT } from '../i18n/I18nContext';
import type { Language } from '../i18n/core';
import { I18nProvider } from '../i18n/I18nContext';
import { setShopGraphics } from '../graphics/library';
import { setBottleCatalog, setTemplateCatalog } from '../templates/catalog';
import { parseDesignerConfig, type DesignerConfig, type EmbedInput } from './config';
import { registerFonts } from './fontFaces';
import { PopupSteps, type PopupFullCover } from './PopupSteps';
import type { StyleSources } from '../styles/runner';
import { shopStyleSources } from './styleSources';
import type { LabelSave } from './SaveLabelPanel';

let prepared: {
  input: EmbedInput;
  config: DesignerConfig;
  styleSources: StyleSources | null;
} | null = null;

/** Reads the designer's settings once and sets the shop's bottle, templates and graphics. */
function prepare(input: EmbedInput): NonNullable<typeof prepared> {
  if (prepared?.input === input) return prepared;
  const config = parseDesignerConfig(input);
  // The photo styles' files in the shop's Files (AGENTS.md, "Photo styles"), if offered.
  const styleSources = shopStyleSources(input.styleFilesJson, location.href, config.warnings);
  for (const warning of config.warnings) console.warn(`Wine Label Designer: ${warning}`);
  // The product's bottle only: the shop chooses it, the shopper does not.
  setBottleCatalog(config.bottle ? [config.bottle] : null);
  // The bottle's own templates (and the empty label), not the built-in ones.
  setTemplateCatalog(config.templates, config.labelSize);
  setShopGraphics(config.graphics);
  registerFonts(document.fonts);
  prepared = { input, config, styleSources };
  return prepared;
}

interface DesignerProps {
  input: EmbedInput;
  /** The shop's language. */
  language: Language;
  labelSave: LabelSave;
  /** Counts the saved labels (a saved label opens again at step 2). */
  saves: number;
  /** A design from "My label designs" to continue with (opens at step 2), or null. */
  linkedDesign?: Design | null;
  /** What to design: the personalised label or the full cover (the variant's). */
  labelKind?: LabelKind;
}

export default function Designer({
  input,
  language,
  labelSave,
  saves,
  linkedDesign = null,
  labelKind = 'label',
}: DesignerProps) {
  const { config, styleSources } = prepare(input);
  // Each kind keeps its own popup once opened, so switching the variant loses nothing.
  const [kinds, setKinds] = useState<readonly LabelKind[]>([labelKind]);
  if (!kinds.includes(labelKind)) setKinds([...kinds, labelKind]);
  const steps = (kind: LabelKind, fullCover: PopupFullCover | null) => (
    <PopupSteps
      initialBottleId={config.bottle?.id}
      labelSave={labelSave}
      collarAllowed={config.collarAllowed}
      collarTemplates={config.collarTemplates}
      labelSize={fullCover ? fullCover.offer.designArea : config.labelSize}
      saves={saves}
      // A design opens only as its kind (docs/specs/full-cover-label.md, decision 10).
      linkedDesign={linkedDesign && labelKindOf(linkedDesign) === kind ? linkedDesign : null}
      styleSources={styleSources}
      fullCover={fullCover}
    />
  );
  // All texts: the product page has only the block's (src/embed/blockMessages.ts).
  return (
    <I18nProvider language={language}>
      {kinds.map((kind) => (
        <div key={kind} className="popup-kind" hidden={kind !== labelKind}>
          {kind === 'fullCover' ? (
            <FullCoverSteps config={config}>{(fullCover) => steps(kind, fullCover)}</FullCoverSteps>
          ) : (
            steps(kind, null)
          )}
        </div>
      ))}
    </I18nProvider>
  );
}

/** The panel's layout per product, made once: its fonts are loaded and its text measured. */
const panels = new WeakMap<object, Promise<{ layout: PanelLayout } | { problem: string }>>();

/**
 * The full cover's popup, once its panel is laid out with the product's details; else a message
 * (and the reason in the console): never a full cover without its mandatory details.
 */
function FullCoverSteps({
  config,
  children,
}: {
  config: DesignerConfig;
  children: (fullCover: PopupFullCover) => React.ReactNode;
}) {
  const t = useT();
  const offer = config.fullCover;
  const [panel, setPanel] = useState<
    { kind: 'loading' } | { kind: 'none' } | { kind: 'ready'; layout: PanelLayout }
  >(offer ? { kind: 'loading' } : { kind: 'none' });
  useEffect(() => {
    if (!offer) return;
    let active = true;
    let prepared = panels.get(offer);
    if (!prepared) {
      prepared = preparePanel(offer);
      panels.set(offer, prepared);
    }
    void prepared.then((result) => {
      if (!active) return;
      if ('problem' in result) {
        console.warn(`Wine Label Designer: No full cover for this product: ${result.problem}.`);
        setPanel({ kind: 'none' });
      } else setPanel({ kind: 'ready', layout: result.layout });
    });
    return () => {
      active = false;
    };
  }, [offer]);
  if (panel.kind === 'loading') {
    return (
      <p className="label-dialog-loading" role="status">
        {t('export:fullCover.loading')}
      </p>
    );
  }
  if (panel.kind === 'none' || !offer) {
    return (
      <p className="label-dialog-loading" role="alert">
        {t('export:fullCover.notOffered')}
      </p>
    );
  }
  return children({ offer, layout: panel.layout, templates: config.fullCoverTemplates });
}

// The designer in the product page's popup, loaded as its own file: when the browser is idle
// after the page has loaded, or at the latest when the shopper opens the popup (LabelOption.tsx).
// The product page itself loads only the block (main.tsx, blockConfig.ts).
import type { Design } from '../model/schema';
import type { Language } from '../i18n/core';
import { I18nProvider } from '../i18n/I18nContext';
import { setShopGraphics } from '../graphics/library';
import { setBottleCatalog, setTemplateCatalog } from '../templates/catalog';
import { parseDesignerConfig, type DesignerConfig, type EmbedInput } from './config';
import { registerFonts } from './fontFaces';
import { PopupSteps } from './PopupSteps';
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
}

export default function Designer({
  input,
  language,
  labelSave,
  saves,
  linkedDesign = null,
}: DesignerProps) {
  const { config, styleSources } = prepare(input);
  // All texts: the product page has only the block's (src/embed/blockMessages.ts).
  return (
    <I18nProvider language={language}>
      <PopupSteps
        initialBottleId={config.bottle?.id}
        labelSave={labelSave}
        collarAllowed={config.collarAllowed}
        collarTemplates={config.collarTemplates}
        labelSize={config.labelSize}
        saves={saves}
        linkedDesign={linkedDesign}
        styleSources={styleSources}
      />
    </I18nProvider>
  );
}

// Entry of the embedded build (vite.embed.config.ts), for a shop's product page such as
// Shopify's. The page has an element with the attribute data-wine-label-designer (with the
// shop language, the id of the product's built-in bottle and its colours, the label option and a JSON script
// with the product's variants, see config.ts), and loads wine-label-designer.js as a module script.
// The element shows "Design label" (or "Edit label"); the designer opens in a popup, also when
// the shopper picks the personalised label in the theme's picker (LabelOption.tsx). The app
// lives in a shadow root on that element, so the shop theme's CSS and the app's CSS stay
// apart. Its files (chunks, fonts, pictures) load next to this script, from the shop's CDN.
// Outside its element, it only adds its PDF field to the theme's product forms and selects the
// label in the theme's picker (themeForm.ts). It stores nothing.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { TranslationProvider } from '../i18n/context';
import '../styles.css';
import { parseBlockConfig, type EmbedInput } from './blockConfig';
import { createBlockI18n } from './blockMessages';
import { LabelOption } from './LabelOption';
import { ROOT_CLASS } from './shadowCss';
import { ThemeForm } from './themeForm';

export const HOST_SELECTOR = '[data-wine-label-designer]';
/** The built stylesheet, next to this script (named in vite.embed.config.ts). */
const STYLESHEET_FILE = 'wine-label-designer.css';

function mount(host: HTMLElement): void {
  if (host.shadowRoot) return;
  const input: EmbedInput = {
    language: host.dataset.language,
    bottleId: host.dataset.bottle,
    glassColor: host.dataset.glassColor,
    capsuleColor: host.dataset.capsuleColor,
    collar: host.dataset.collar,
    collarHeight: host.dataset.collarHeight,
    labelWidth: host.dataset.labelWidth,
    labelHeight: host.dataset.labelHeight,
    fullCoverWidth: host.dataset.fullCoverWidth,
    fullCoverHeight: host.dataset.fullCoverHeight,
    fullCoverPanelWidth: host.dataset.fullCoverPanelWidth,
    wineInfoJson: host.querySelector('script[data-wine-info]')?.textContent ?? null,
    labelLanguage: host.dataset.labelLanguage,
    templatesJson: host.querySelector('script[data-templates]')?.textContent ?? null,
    graphicsJson: host.querySelector('script[data-graphics]')?.textContent ?? null,
    styleFilesJson: host.querySelector('script[data-style-files]')?.textContent ?? null,
    collarTemplatesJson: host.querySelector('script[data-collar-templates]')?.textContent ?? null,
    fullCoverTemplatesJson:
      host.querySelector('script[data-full-cover-templates]')?.textContent ?? null,
    productJson: host.querySelector('script[data-product]')?.textContent ?? null,
    myDesignsJson: host.querySelector('script[data-my-designs]')?.textContent ?? null,
    labelOption: host.dataset.labelOption,
    labelValue: host.dataset.labelValue,
    originalValue: host.dataset.originalValue,
    fullCoverValue: host.dataset.fullCoverValue,
  };
  // Only what the block needs now; the designer reads the rest when it loads (Designer.tsx).
  const config = parseBlockConfig(input, navigator.languages);
  for (const warning of config.warnings) console.warn(`Wine Label Designer: ${warning}`);
  // The designer is offered only as the personalised label of a product (AGENTS.md, "Order
  // upload"). Without the label settings it shows nothing.
  const { labelOrder } = config;
  if (!labelOrder) {
    console.warn('Wine Label Designer: no personalised label on this page, so nothing is shown.');
    return;
  }

  const shadow = host.attachShadow({ mode: 'open' });
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL(STYLESHEET_FILE, import.meta.url).href;
  const container = document.createElement('div');
  container.className = `${ROOT_CLASS} label-option-root`;
  container.lang = config.language;
  // German and English are written left to right, also on a right-to-left shop page.
  container.dir = 'ltr';
  shadow.append(stylesheet, container);

  // Only the block's own texts: the designer brings the others when it loads (Designer.tsx).
  const { t } = createBlockI18n(config.language);
  // Render once the styles are there (or failed), so the shop never shows an unstyled app.
  // One bridge to the theme's product forms for the page's lifetime.
  const themeForm = new ThemeForm(document, labelOrder, t('export:label.required'));
  const render = () => {
    createRoot(container).render(
      <StrictMode>
        <TranslationProvider t={t}>
          <LabelOption themeForm={themeForm} language={config.language} input={input} />
        </TranslationProvider>
      </StrictMode>,
    );
  };
  stylesheet.addEventListener('load', render, { once: true });
  stylesheet.addEventListener('error', render, { once: true });
}

const hosts = document.querySelectorAll<HTMLElement>(HOST_SELECTOR);
if (hosts.length > 1) console.warn('Wine Label Designer: only one designer per page is supported.');
if (hosts[0]) mount(hosts[0]);

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../i18n/I18nContext';
import { DesignFileControls } from './DesignFileControls';
import { createEmptyDesign } from './schema';

const noop = () => undefined;

describe('DesignFileControls', () => {
  it('renders a save button and a JSON file input', () => {
    const html = renderToStaticMarkup(
      <I18nProvider language="en">
        <DesignFileControls design={createEmptyDesign()} onLoad={noop} />
      </I18nProvider>,
    );
    expect(html).toContain('Save design');
    expect(html).toContain('Open design');
    expect(html).toContain('accept=".json,application/json"');
    // The browser's own field is hidden; the app's button opens it (in the page's language).
    expect(html).toMatch(/<input[^>]*hidden/);
    expect(html).toMatch(/<button[^>]*>Open design<\/button>/);
  });

  it('uses the German texts in German', () => {
    const html = renderToStaticMarkup(
      <I18nProvider language="de">
        <DesignFileControls design={createEmptyDesign()} onLoad={noop} />
      </I18nProvider>,
    );
    // Says where it goes (2026-12-16): next to "Etikett speichern" in the shop's last step.
    expect(html).toContain('Entwurf auf Ihrem Gerät speichern');
    expect(html).toContain('Entwurf öffnen');
  });
});

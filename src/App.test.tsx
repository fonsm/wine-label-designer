import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App', () => {
  it('renders the "Wine Label Designer" heading', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('<h1>Wine Label Designer</h1>');
  });

  it('renders the German heading and language switch in German', () => {
    const html = renderToStaticMarkup(<App language="de" />);
    expect(html).toContain('<h1>Weinetiketten-Designer</h1>');
    expect(html).toContain('aria-label="Sprache"');
  });

  it('shows the bottle preview next to the editor (loaded on demand)', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('data-testid="bottle-preview"');
    expect(html).toContain('Loading the 3D preview');
  });

  describe('embedded in a shop page', () => {
    it("fits into the shop's page: no <main>, no page title, no language switch", () => {
      const html = renderToStaticMarkup(<App embedded language="de" />);
      expect(html).not.toContain('<main');
      expect(html).not.toContain('<h1');
      expect(html).not.toContain('aria-label="Sprache"');
      expect(html).toMatch(/<section[^>]*aria-label="Weinetiketten-Designer"/);
      expect(html).toContain('data-testid="bottle-preview"');
    });

    it("offers no bottle choice (the product's bottle is set in the shop)", () => {
      // The templates and bottles are a block behind the toolbar's first button (closed at
      // first, since 2026-12-16): its name says whether the bottle can be chosen.
      const embedded = renderToStaticMarkup(<App embedded initialBottleId="schlegel-750" />);
      expect(embedded).not.toContain('aria-label="Bottle"');
      expect(embedded).toContain('aria-label="Templates"');
      expect(embedded).not.toContain('Templates and bottle');
      expect(embedded).toContain('data-bottle="schlegel-750"');
      // The standalone app keeps it, starting with the given bottle.
      const standalone = renderToStaticMarkup(<App initialBottleId="schlegel-750" />);
      expect(standalone).toContain('aria-label="Templates and bottle"');
      expect(standalone).toContain('data-bottle="schlegel-750"');
    });
  });
});

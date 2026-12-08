import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from '../i18n/I18nContext';
import { PNG_DATA_URL } from '../model/testing/fixtures';
import { INITIAL_CROP } from '../upload/crop';
import { SealPhotoCrop } from './SealPhotoCrop';

describe('SealPhotoCrop (fitting the photo into the seal)', () => {
  it('offers its controls only once the photo has loaded: a change before would be lost', () => {
    // The first render, before the photo is decoded (a static render never decodes it).
    const html = renderToStaticMarkup(
      <I18nProvider language="en">
        <SealPhotoCrop
          source={{ dataUrl: PNG_DATA_URL, type: 'image/png' }}
          view={INITIAL_CROP}
          diameterMm={32}
          onApply={() => undefined}
          onCancel={() => undefined}
        />
      </I18nProvider>,
    );
    const ranges = html.match(/<input[^>]*type="range"[^>]*>/g) ?? [];
    expect(ranges).toHaveLength(2);
    for (const range of ranges) expect(range).toMatch(/\sdisabled=""/);
    const buttons = html.match(/<button[^>]*>[^<]*<\/button>/g) ?? [];
    // Turn 90°, Centre and Apply wait for the photo; only Cancel works at once.
    expect(buttons.filter((button) => !/\sdisabled=""/.test(button))).toHaveLength(1);
  });
});

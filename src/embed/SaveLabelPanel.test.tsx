import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from '../App';
import { createI18n, type Language } from '../i18n';
import { I18nProvider } from '../i18n/I18nContext';
import { createEmptyDesign } from '../model/schema';
import {
  MAX_ORDER_PDF_BYTES,
  SaveLabelPanel,
  orderPdfTooLarge,
  orderTooLarge,
} from './SaveLabelPanel';

const SAVE = { start: () => () => undefined };

function render(language: Language = 'en', design = createEmptyDesign()) {
  return renderToStaticMarkup(
    <I18nProvider language={language}>
      <SaveLabelPanel design={design} save={SAVE} />
    </I18nProvider>,
  );
}

describe('SaveLabelPanel', () => {
  it('says what happens with the PDF before the button, and links the two', () => {
    const { t } = createI18n('en');
    const html = render();
    const notice = html.indexOf(t('export:label.saveNotice'));
    expect(notice).toBeGreaterThan(-1);
    expect(notice).toBeLessThan(html.lastIndexOf(t('export:label.save')));
    const noticeId = /<p id="([^"]+)"[^>]*>[^<]*print PDF/.exec(html)?.[1];
    expect(noticeId).toBeDefined();
    expect(html).toMatch(new RegExp(`<button[^>]*aria-describedby="${String(noticeId)}"`));
  });

  it('mentions photos and the shop in the notices', () => {
    for (const key of ['export:label.saveNotice', 'export:label.notice']) {
      expect(createI18n('en').t(key)).toMatch(/photos.*shop|shop.*photos/);
      expect(createI18n('de').t(key)).toMatch(/Fotos.*Shop|Shop.*Fotos/);
    }
  });

  it('says that the design file goes with the label too (AGENTS.md, "Order upload")', () => {
    for (const key of ['export:label.saveNotice', 'export:label.notice']) {
      expect(createI18n('en').t(key)).toMatch(/design/);
      expect(createI18n('de').t(key)).toMatch(/Design/);
    }
  });

  it('uses the shorter wording the project owner approved (2026-12-16)', () => {
    expect(createI18n('de').t('export:label.saveNotice')).toBe(
      'Ihr Etikett (Druck-PDF und Design-Datei mit allen Fotos) wird an dieses Produkt angehängt und erst mit dem Warenkorb an den Shop gesendet. Der Shop speichert es, um Ihre Bestellung zu drucken und Ihr Design wieder öffnen zu können.',
    );
    expect(createI18n('en').t('export:label.saveNotice')).toBe(
      'Your label (print PDF and design file, including any photos) is attached to this product and sent to the shop only with your cart. The shop stores it to print your order and to open your design again.',
    );
  });

  it('says when a photo spot is still empty, before the button (it prints nothing)', () => {
    const spot = {
      id: 'spot',
      type: 'image' as const,
      x: 10,
      y: 10,
      width: 40,
      height: 50,
      rotation: 0,
      opacity: 1,
      assetId: null,
      style: { fit: 'cover' as const },
    };
    const withSpot = { ...createEmptyDesign(), elements: [spot] };
    for (const language of ['de', 'en'] as const) {
      const { t } = createI18n(language);
      const html = render(language, withSpot);
      const notice = html.indexOf(t('export:emptyPhotoSpot'));
      expect(notice).toBeGreaterThan(-1);
      expect(notice).toBeLessThan(html.lastIndexOf(t('export:label.save')));
      expect(render(language)).not.toContain(t('export:emptyPhotoSpot'));
    }
    expect(createI18n('de').t('export:emptyPhotoSpot')).toBe(
      'Ihr Foto fehlt noch. Dieser Platz bleibt im Druck leer.',
    );
  });

  it('is translated', () => {
    const html = render('de');
    expect(html).toContain(createI18n('de').t('export:label.save'));
  });
});

describe('Save label in the app', () => {
  const button = createI18n('en').t('export:label.save');

  it('is offered only embedded, in the popup', () => {
    expect(renderToStaticMarkup(<App embedded labelSave={SAVE} />)).toContain(button);
    expect(renderToStaticMarkup(<App embedded />)).not.toContain(button);
    expect(renderToStaticMarkup(<App labelSave={SAVE} />)).not.toContain(button);
  });
});

describe('the order PDF size limit (Shopify accepts files up to 20 MB)', () => {
  it('is 20 MB, counted as 20,000,000 bytes to stay below the limit either way', () => {
    expect(MAX_ORDER_PDF_BYTES).toBe(20_000_000);
  });

  it('lets a PDF up to the limit through', () => {
    expect(orderPdfTooLarge(MAX_ORDER_PDF_BYTES)).toBeNull();
    expect(orderPdfTooLarge(1_000)).toBeNull();
  });

  it('stops a larger one, with its size in MB (rounded up, so it never reads as 20.0)', () => {
    expect(orderPdfTooLarge(MAX_ORDER_PDF_BYTES + 1)).toEqual({ sizeMb: '20.1', maxMb: '20' });
    expect(orderPdfTooLarge(23_456_789)).toEqual({ sizeMb: '23.5', maxMb: '20' });
  });

  it('counts the PDF and the design file together (the owner’s decision of 2026-12-08)', () => {
    expect(orderTooLarge(15_000_000, 5_000_000)).toBeNull();
    expect(orderTooLarge(15_000_000, 6_000_000)).toEqual({ sizeMb: '21.0', maxMb: '20' });
    expect(orderTooLarge(19_000_000, 1_000_001)).toEqual({ sizeMb: '20.1', maxMb: '20' });
  });

  it('explains it in both languages: the size, the limit, and what helps', () => {
    for (const language of ['en', 'de'] as const) {
      const { t } = createI18n(language);
      const message = t('export:label.tooLarge', { size: '23.5', max: '20' });
      expect(message, language).toContain('23.5');
      expect(message, language).toContain('20');
      expect(message, language).toMatch(language === 'en' ? /photos/ : /Fotos/);
    }
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createI18n, type Language } from '../i18n';
import { I18nProvider } from '../i18n/I18nContext';
import { PNG_DATA_URL } from '../model/testing/fixtures';
import { SealPhotoField } from './SealPhotoField';

function render(photo: { id: string; url: string } | null, language: Language = 'en') {
  return renderToStaticMarkup(
    <I18nProvider language={language}>
      <SealPhotoField
        diameterMm={32}
        photoId={photo?.id}
        photoUrl={photo?.url ?? null}
        dispatch={() => undefined}
      />
    </I18nProvider>,
  );
}

describe('SealPhotoField (the photo in the seal, in the popup)', () => {
  const { t } = createI18n('en');

  it('offers the upload with its hint, and no buttons while there is no photo', () => {
    const html = render(null);
    expect(html).toContain(t('editor:collar.sealPhoto'));
    expect(html).toContain(t('editor:collar.sealPhotoHint'));
    expect(html).not.toContain(t('editor:collar.adjustSealPhoto'));
    expect(html).not.toContain(t('editor:collar.removeSealPhoto'));
  });

  it('offers "Adjust photo" and "Remove photo" once a photo is in the seal', () => {
    const html = render({ id: 'seal-photo', url: PNG_DATA_URL });
    expect(html).toContain(t('editor:collar.adjustSealPhoto'));
    expect(html).toContain(t('editor:collar.removeSealPhoto'));
  });

  it('is translated', () => {
    const html = render({ id: 'seal-photo', url: PNG_DATA_URL }, 'de');
    const de = createI18n('de').t;
    expect(html).toContain(de('editor:collar.sealPhoto'));
    expect(html).toContain(de('editor:collar.adjustSealPhoto'));
  });
});

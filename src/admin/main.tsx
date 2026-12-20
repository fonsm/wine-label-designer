// Entry of the admin page (admin/index.html), shown by Shopify in the shop's admin.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { addMessages } from '../i18n/app';
import { detectLanguage } from '../i18n/core';
import { I18nProvider } from '../i18n/I18nContext';
import '../fonts/fonts.css';
import '../styles.css';
import { AdminApp } from './AdminApp';
import { libraryMessages } from '../templates/libraryMessages';
import { adminMessages } from './messages';

// The admin page's own texts (not part of the shop's or the workshop's bundle).
addMessages('admin', adminMessages);
addMessages('library', libraryMessages);

const root = document.getElementById('admin');
if (root) {
  const language = detectLanguage(navigator.languages);
  document.documentElement.lang = language;
  createRoot(root).render(
    <StrictMode>
      <I18nProvider language={language}>
        <AdminApp />
      </I18nProvider>
    </StrictMode>,
  );
}

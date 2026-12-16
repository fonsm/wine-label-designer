// Pictures in label templates (owner decision 2026-12-16): allowed when LICENSES.md names each
// one in its "Template pictures" section, as `<template id>/<asset id>` in backticks.

const SECTION = '## Template pictures';
const KEY = /`([a-z0-9][a-z0-9-]{0,63}\/[A-Za-z0-9][A-Za-z0-9_-]{0,63})`/g;

/** The `<template id>/<asset id>` keys listed in LICENSES.md's "Template pictures" section. */
export function licensedPictures(licensesMarkdown: string): Set<string> {
  const start = licensesMarkdown.indexOf(SECTION);
  if (start === -1) return new Set();
  const rest = licensesMarkdown.slice(start + SECTION.length);
  const end = rest.search(/^## /m);
  const section = end === -1 ? rest : rest.slice(0, end);
  return new Set(Array.from(section.matchAll(KEY), (match) => match[1] ?? ''));
}

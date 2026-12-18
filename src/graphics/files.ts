// The library's SVG files, each its own small script: the list of about 200 loads with the first
// graphic a label or the gallery needs, not with the editor (docs/specs/quality.md, "First load").
const FILES = import.meta.glob<string>('./svg/*.svg', { query: '?raw', import: 'default' });

/** A built-in graphic's SVG text, or null for an unknown id. */
export function loadGraphicFile(id: string): Promise<string | null> {
  return FILES[`./svg/${id}.svg`]?.() ?? Promise.resolve(null);
}

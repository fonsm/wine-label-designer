// The photo style files of the standalone app and the admin page: their own static files, put
// into the build by scripts/styleFiles.mjs (AGENTS.md, "Photo styles").
import files from 'virtual:style-files';
import { STYLE_FILE_CHECKS } from './catalog';
import type { StyleSources } from './runner';

export const appStyleSources: StyleSources = {
  runtime: { url: files.runtime, ...STYLE_FILE_CHECKS.runtime },
  models: {
    udnie: { url: files.udnie, ...STYLE_FILE_CHECKS.udnie },
    sketch: { url: files.sketch, ...STYLE_FILE_CHECKS.sketch },
    ink: { url: files.ink, ...STYLE_FILE_CHECKS.ink },
  },
};

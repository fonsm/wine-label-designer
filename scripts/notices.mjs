// Third-party notices: the licence texts of the libraries and fonts that a build actually ships.
// MIT, ISC, BSD and the SIL OFL ask for their copyright and licence notice to go with every
// copy. The Vite plugin (thirdPartyNotices) puts this text into the build; the app shows it
// under "Licences".
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const NODE_MODULES = '/node_modules/';
const LICENCE_FILE = /^(licen[cs]e|copying|notice)(\.(md|txt|markdown))?$/i;

/** The installed package directory a bundled module comes from, or null for the app's own code. */
export function packageDirOf(id) {
  const path = id.replace(/^\0/, '').replace(/\?.*$/, '').replaceAll('\\', '/');
  const at = path.lastIndexOf(NODE_MODULES);
  if (at < 0) return null;
  const rest = path.slice(at + NODE_MODULES.length).split('/');
  const nameParts = rest[0]?.startsWith('@') ? 2 : 1;
  if (rest.length <= nameParts) return null;
  return path.slice(0, at + NODE_MODULES.length) + rest.slice(0, nameParts).join('/');
}

function authorOf(pkg) {
  const author = pkg.author;
  if (!author) return null;
  return typeof author === 'string' ? author : (author.name ?? null);
}

/**
 * The notices text for these bundled modules and fonts.
 * @param {{ moduleIds: Iterable<string>, fonts: { name: string, licenseFile: string }[],
 *   readFile?: (path: string) => string, listDir?: (dir: string) => string[] }} input
 */
export function noticesText({
  moduleIds,
  fonts,
  graphics = [],
  styles = [],
  readFile = (path) => readFileSync(path, 'utf8'),
  listDir = (dir) => readdirSync(dir),
}) {
  const dirs = new Set();
  for (const id of moduleIds) {
    const dir = packageDirOf(id);
    if (dir) dirs.add(dir);
  }
  const packages = [...dirs].map((dir) => {
    const pkg = JSON.parse(readFile(`${dir}/package.json`));
    const licence = typeof pkg.license === 'object' ? pkg.license?.type : pkg.license;
    const file = listDir(dir).find((name) => LICENCE_FILE.test(name));
    return {
      title: `${String(pkg.name)} ${String(pkg.version)} (${String(licence ?? 'unknown')})`,
      author: authorOf(pkg),
      text: file ? readFile(`${dir}/${file}`).trim() : null,
    };
  });
  // One entry per package and version (a package can be installed in two places).
  const unique = [...new Map(packages.map((each) => [each.title, each])).values()].sort((a, b) =>
    a.title.localeCompare(b.title),
  );

  const sections = unique.map((each) =>
    [
      each.title,
      ...(each.author ? [each.author] : []),
      each.text ??
        'The package has no licence file; its package.json states the licence named above.',
    ].join('\n'),
  );
  for (const font of fonts) {
    sections.push(`${font.name} (font)\n${readFile(font.licenseFile).trim()}`);
  }
  for (const source of graphics) {
    sections.push(
      `${source.name} (graphics)\n${source.credit}\n${readFile(source.licenseFile).trim()}`,
    );
  }
  for (const source of styles) {
    sections.push(
      `${source.name} (photo styles)\n${source.credit}\n${readFile(source.licenseFile).trim()}`,
    );
  }
  const rule = `\n\n${'-'.repeat(72)}\n\n`;
  return `Third-party software and fonts in this app\n\n${sections.join(rule)}\n`;
}

const FONTS_DIR = join(dirname(fileURLToPath(import.meta.url)), '../src/assets/fonts');

/** The app's fonts and their licence files (src/assets/fonts/OFL-<Name>.txt). */
export function appFonts(listDir = (dir) => readdirSync(dir)) {
  return listDir(FONTS_DIR)
    .filter((name) => /^OFL-.+\.txt$/.test(name))
    .map((name) => ({
      name: name
        .slice('OFL-'.length, -'.txt'.length)
        .replace(/([a-z])([A-Z])|([A-Z])([A-Z][a-z])/g, (_, a, b, c, d) =>
          a ? `${a} ${b}` : `${c} ${d}`,
        ),
      licenseFile: join(FONTS_DIR, name),
    }));
}

const GRAPHIC_LICENCES_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '../src/graphics/licenses',
);

/** The graphics library's licensed sources (src/graphics/licenses; see LICENSES.md). */
export function appGraphicLicences() {
  return [
    {
      name: 'Lucide icons',
      /** Ids of its graphics start with this (src/graphics/library.ts). */
      prefix: 'lucide-',
      credit: 'Icons from Lucide (https://lucide.dev), ISC licence.',
      licenseFile: join(GRAPHIC_LICENCES_DIR, 'Lucide-LICENSE.txt'),
    },
    {
      name: 'Twemoji',
      prefix: 'twemoji-',
      credit:
        'Emoji graphics from Twemoji, Copyright Twitter, Inc and other contributors, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Changed: a size was added to each file.',
      licenseFile: join(GRAPHIC_LICENCES_DIR, 'Twemoji-LICENSE-GRAPHICS.txt'),
    },
    {
      name: 'Tabler Icons',
      prefix: 'tabler-',
      credit:
        'Icons from Tabler Icons (https://tabler.io/icons), Copyright (c) 2020-2026 Paweł Kuna, MIT licence. Changed: drawn with a 1.5 line instead of 2.',
      licenseFile: join(GRAPHIC_LICENCES_DIR, 'Tabler-LICENSE.txt'),
    },
    {
      name: 'Game Icons',
      prefix: 'game-icons-',
      credit:
        'Icons from game-icons.net by Delapouite, Lorc, Skoll, Caro Asercion and sbed, licensed under CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Changed: the black background was removed, and each icon is drawn in one colour that can be chosen.',
      licenseFile: join(GRAPHIC_LICENCES_DIR, 'GameIcons-LICENSE-CC-BY-3.0.txt'),
    },
  ];
}

const STYLE_LICENCES_DIR = join(dirname(fileURLToPath(import.meta.url)), '../src/styles/licenses');

/** The file the runtime's own third-party notices are shipped in (scripts/styleFiles.mjs). */
export const STYLE_RUNTIME_NOTICES_NAME = 'wine-label-style-runtime-notices.txt';

/**
 * The photo styles' licensed sources (src/styles/licenses; see LICENSES.md), named when a build
 * ships their files. The runtime's own third-party notices (338 kB) ship as a file of their own.
 */
export function appStyleLicences() {
  return [
    {
      name: 'ONNX Runtime 1.31.1 (WebAssembly)',
      prefix: 'wine-label-style-runtime-',
      credit: `Copyright (c) Microsoft Corporation, MIT licence. The third-party software in it and its licences: assets/${STYLE_RUNTIME_NOTICES_NAME}.`,
      licenseFile: join(STYLE_LICENCES_DIR, 'onnxruntime-LICENSE.txt'),
    },
    {
      name: 'Fast neural style model (Udnie)',
      prefix: 'wine-label-style-udnie-',
      credit:
        "Trained models from PyTorch's examples (pytorch/examples, fast_neural_style), through the ONNX model zoo; weights stored at half size for this app. BSD 3-Clause licence.",
      licenseFile: join(STYLE_LICENCES_DIR, 'pytorch-examples-LICENSE.txt'),
    },
    {
      name: 'Informative Drawings models (Sketch, Ink)',
      prefix: 'wine-label-style-sketch-',
      credit:
        'Trained models from "Learning to generate line drawings that convey geometry and semantics" (Caroline Chan, Fredo Durand, Phillip Isola, 2022; carolineec/informative-drawings), converted to ONNX and stored at half size for this app. MIT licence.',
      licenseFile: join(STYLE_LICENCES_DIR, 'informative-drawings-LICENSE.txt'),
    },
  ];
}

export const NOTICES_MODULE = 'virtual:third-party-notices';
const RESOLVED = `\0${NOTICES_MODULE}`;
const PLACEHOLDER = '__WINE_LABEL_THIRD_PARTY_NOTICES__';

/**
 * Vite plugin: `import notices from 'virtual:third-party-notices'` gives the notices text of
 * the build it is part of. The module holds a placeholder that is replaced once the bundle
 * (and so the list of shipped modules) is known.
 */
export function thirdPartyNotices() {
  let building = false;
  return {
    name: 'wine-label-third-party-notices',
    configResolved(config) {
      building = config.command === 'build';
    },
    resolveId(id) {
      return id === NOTICES_MODULE ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) return null;
      const value = building
        ? PLACEHOLDER
        : 'Third-party notices are put together by the production build.';
      return `export default ${JSON.stringify(value)};`;
    },
    generateBundle(_, bundle) {
      const chunks = Object.values(bundle).filter((file) => file.type === 'chunk');
      const target = chunks.find((chunk) => chunk.code.includes(PLACEHOLDER));
      if (!target) return;
      const shippedFiles = Object.keys(bundle).join('\n');
      const text = noticesText({
        moduleIds: chunks.flatMap((chunk) => chunk.moduleIds),
        fonts: appFonts().filter((font) => shippedFiles.includes(font.name.replaceAll(' ', ''))),
        // A source is named when the build ships any of its graphics.
        graphics: appGraphicLicences().filter((source) => shippedFiles.includes(source.prefix)),
        styles: appStyleLicences().filter((source) => shippedFiles.includes(source.prefix)),
      });
      // The placeholder stands in a string literal of any quote style; replace it whole.
      const literal = new RegExp(`(["'\`])${PLACEHOLDER}\\1`);
      if (!literal.test(target.code)) {
        this.error('The third-party notices placeholder was changed by the minifier.');
      }
      target.code = target.code.replace(literal, () => JSON.stringify(text));
    },
  };
}

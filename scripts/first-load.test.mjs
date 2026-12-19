// What the browser loads first (decided by the project owner, 2026-12-16, with the standalone
// app's first load at 249.6 of its 250 kB): the modules a page's entry imports statically, which
// all land in its first file. Konva loads only as its core with the shapes the app draws, and Zod,
// which the editor needs for every change, only as zod/mini (the same checks, about a third of the
// size); the shop config, design links and the admin page, which load later, use normal Zod.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../src');

// Static imports and re-exports. `import type` and `export type` disappear in the build; every
// other import stays, also `import { type X }` (verbatimModuleSyntax keeps it as `import {}`).
const STATIC = [
  /^\s*import\s+(type\s+)?(?:[\w$]+\s*,\s*)?(?:\{[^}]*\}|\*\s+as\s+[\w$]+|[\w$]+)\s+from\s+['"]([^'"]+)['"]/gm,
  /^\s*export\s+(type\s+)?(?:\{[^}]*\}|\*(?:\s+as\s+[\w$]+)?)\s+from\s+['"]([^'"]+)['"]/gm,
];
const SIDE_EFFECT = /^\s*import\s+['"]([^'"]+)['"]/gm;

/** The specifiers a module imports at run time (not its dynamic `import()`s). @returns {string[]} */
function runtimeImports(file) {
  const code = readFileSync(file, 'utf8');
  const found = [];
  for (const pattern of STATIC) {
    for (const [, typeOnly, specifier] of code.matchAll(pattern)) {
      if (!typeOnly && specifier) found.push(specifier);
    }
  }
  for (const [, specifier] of code.matchAll(SIDE_EFFECT)) if (specifier) found.push(specifier);
  return found;
}

/** The app's own module a relative specifier points to, or null (CSS, JSON, other files). */
function resolveLocal(from, specifier) {
  const base = resolve(dirname(from), specifier.replace(/\?.*$/, ''));
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]) {
    if (/\.tsx?$/.test(candidate) && existsSync(candidate)) return candidate;
  }
  return null;
}

/** Every module the entry loads first, with the packages each imports. */
function firstLoad(entry) {
  const modules = new Map();
  const queue = [join(SRC, entry)];
  for (let file = queue.pop(); file; file = queue.pop()) {
    if (modules.has(file)) continue;
    const specifiers = runtimeImports(file);
    modules.set(
      file,
      specifiers.filter((specifier) => !specifier.startsWith('.')),
    );
    for (const specifier of specifiers.filter((each) => each.startsWith('.'))) {
      const local = resolveLocal(file, specifier);
      if (local) queue.push(local);
    }
  }
  return modules;
}

/** The modules that import a package matching `test`, relative to src. */
function importersOf(modules, test) {
  return [...modules]
    .filter(([, packages]) => packages.some(test))
    .map(([file]) => relative(SRC, file))
    .sort();
}

/** Every module of the app (not the tests). */
function allModules(dir = SRC) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return allModules(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith('.d.ts')
      ? [path]
      : [];
  });
}

const isZod = (name) => name === 'zod' || name.startsWith('zod/');
/** Zod with its methods (`z.string().max(…)`), which a bundle cannot trim. */
const isFullZod = (name) => isZod(name) && name !== 'zod/mini';

describe("what a page's entry loads first", () => {
  it('the standalone app: Zod only as zod/mini (the editor checks every change with it)', () => {
    const modules = firstLoad('main.tsx');
    // (The walk itself works: the editor and its canvas are there.)
    expect([...modules.keys()].map((file) => relative(SRC, file))).toContain(
      'editor/LabelCanvas.tsx',
    );
    expect(importersOf(modules, isFullZod)).toEqual([]);
    expect(importersOf(modules, isZod)).toEqual(['model/schema.ts', 'templates/bottles.ts']);
  });

  it("the graphics' names and the list of their files load after the editor, also in the shop", () => {
    // (2026-12-18, at 249.9 of its 250 kB: about 200 graphics, named in two languages.)
    for (const entry of ['main.tsx', 'embed/Designer.tsx']) {
      const files = [...firstLoad(entry).keys()].map((file) => relative(SRC, file));
      expect(files, entry).toContain('editor/LabelCanvas.tsx');
      expect(
        files.filter((file) => /^graphics\/(messages|files|GraphicsPanel)\./.test(file)),
        entry,
      ).toEqual([]);
    }
  });

  it("the shop's designer and its design links: Zod only as zod/mini too", () => {
    // (2026-12-18: the shop's settings were the only part that still brought all of Zod, 24 kB.)
    for (const entry of ['embed/Designer.tsx', 'embed/linkedDesign.ts']) {
      const modules = firstLoad(entry);
      expect(importersOf(modules, isZod), entry).toContain('model/schema.ts');
      expect(importersOf(modules, isFullZod), entry).toEqual([]);
    }
  });

  it("the shop's product page: without Zod too", () => {
    expect(importersOf(firstLoad('embed/main.tsx'), isZod)).toEqual([]);
  });

  it("the shop's product page: only the block's own texts; the designer brings the rest", () => {
    // (2026-12-17, at 97.3 of its 100 kB: all texts of every part, in both languages, were there.)
    const files = [...firstLoad('embed/main.tsx').keys()].map((file) => relative(SRC, file));
    expect(files).toContain('embed/blockMessages.ts');
    expect(
      files.filter((file) => /(^|\/)messages\.ts$/.test(file) || file === 'i18n/index.ts'),
    ).toEqual(['preview/messages.ts']);
  });

  it("the shop's block finds every text it shows in its own texts", async () => {
    const { createBlockI18n } = await import('../src/embed/blockMessages.ts');
    // The block, and the small bottle preview it shows after saving (loaded later, but drawn with
    // the block's texts). The designer has all texts (Designer.tsx).
    const files = new Set([
      ...firstLoad('embed/main.tsx').keys(),
      ...firstLoad('preview/BottlePreview.tsx').keys(),
    ]);
    const used = [...files].flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/['"`]([a-z]+:[\w.]+)['"`]/g)].map(([, key]) => key),
    );
    expect(used).toContain('export:label.design');
    for (const language of ['de', 'en']) {
      const i18n = createBlockI18n(language);
      const missing = used.filter((key) => !i18n.exists(key, { lng: language, fallbackLng: [] }));
      expect(missing, language).toEqual([]);
    }
  });
});

describe('Konva', () => {
  it('is loaded as its core with the shapes the app draws, in one place (render/konva.ts)', () => {
    const modules = new Map(allModules().map((file) => [file, runtimeImports(file)]));
    // Never the whole library (about 30 shapes and 20 image filters the app does not use).
    expect(importersOf(modules, (name) => name === 'konva' || name === 'react-konva')).toEqual([]);
    expect(importersOf(modules, (name) => name.startsWith('konva/'))).toEqual(['render/konva.ts']);
    // react-konva's core: its components draw the shapes render/konva.ts adds to Konva.
    for (const [file, specifiers] of modules) {
      for (const specifier of specifiers.filter((each) => each.startsWith('react-konva/'))) {
        expect(specifier, relative(SRC, file)).toBe('react-konva/lib/ReactKonvaCore');
      }
    }
  });
});

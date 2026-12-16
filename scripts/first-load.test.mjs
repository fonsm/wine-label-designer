// What the browser loads first (decided by the project owner, 2026-12-16, with the standalone
// app's first load at 249.6 of its 250 kB): the modules a page's entry imports statically, which
// all land in its first file. Zod loads only where outside data comes in (a design file, the
// shop's data, the admin page), and Konva only as its core with the shapes the app draws.
import { readdirSync, readFileSync, statSync } from 'node:fs';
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

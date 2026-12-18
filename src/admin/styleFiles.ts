// The photo styles' files in the shop's Files (AGENTS.md, "Photo styles", point 1;
// docs/specs/editor.md). The admin page's "Install" takes its own copy of each file (the admin
// build's static files), checks it against its hash, and uploads it with Shopify's staged upload
// (the `write_files` scope, as for shop graphics). The theme block finds the files by their
// exact name (Liquid `file_url`), so a file is installed once under that name: a file already
// there is not uploaded again (Shopify would store a second one under another name).

import { z } from 'zod';
import { STYLE_FILE_CHECKS, STYLE_IDS } from '../styles/catalog';
import { readStyleFile, type StyleFileCheck } from '../styles/core';
import type { StyleFile, StyleSources } from '../styles/runner';
import { adminQuery, uploadToShopFiles, type Fetch } from './api';

export const STYLE_FILE_IDS = ['runtime', ...STYLE_IDS] as const;
export type StyleFileId = (typeof STYLE_FILE_IDS)[number];

/** Which of the files are in the shop's Files under their own name. */
export type InstalledStyleFiles = Record<StyleFileId, boolean>;

const filesSchema = z.object({
  files: z.object({ nodes: z.array(z.object({ url: z.string().nullish() })) }),
});

/** The file name in an address of the shop's Files (without the version query). */
const fileNameOf = (url: string): string =>
  decodeURIComponent(new URL(url, 'https://shop.invalid/').pathname.split('/').pop() ?? '');

async function isInstalled(name: string, fetchFn?: Fetch): Promise<boolean> {
  const data = filesSchema.parse(
    await adminQuery(
      `query StyleFile($query: String!) {
        files(first: 10, query: $query) { nodes { ... on GenericFile { url } } }
      }`,
      { query: `filename:${name}` },
      fetchFn,
    ),
  );
  return data.files.nodes.some((node) => node.url && fileNameOf(node.url) === name);
}

export async function listInstalledStyleFiles(fetchFn?: Fetch): Promise<InstalledStyleFiles> {
  const found = await Promise.all(
    STYLE_FILE_IDS.map((id) => isInstalled(STYLE_FILE_CHECKS[id].name, fetchFn)),
  );
  const [runtime = false, udnie = false, sketch = false, ink = false] = found;
  return { runtime, udnie, sketch, ink };
}

function sourceOf(sources: StyleSources, id: StyleFileId): StyleFile {
  const source = id === 'runtime' ? sources.runtime : sources.models[id];
  if (!source) throw new Error(`The app has no style file "${id}"`);
  return source;
}

async function gzip(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const packed = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(packed).arrayBuffer());
}

/**
 * Installs the files that are missing. Every file is read and checked first, so a file that
 * does not match its hash stops the install before anything is uploaded.
 */
export async function installStyleFiles(
  sources: StyleSources,
  {
    fetchFn = (url, init) => fetch(url, init),
    wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  }: { fetchFn?: Fetch; wait?: (ms: number) => Promise<void> } = {},
): Promise<void> {
  const installed = await listInstalledStyleFiles(fetchFn);
  const missing = STYLE_FILE_IDS.filter((id) => !installed[id]);
  const files: File[] = [];
  for (const id of missing) {
    const source = sourceOf(sources, id);
    const check: StyleFileCheck = { sha256: source.sha256, gzip: source.gzip };
    const content = Uint8Array.from(await readStyleFile(source.url, check, fetchFn));
    // The runtime is stored gzipped (28 MB unpacked, over the shop's 20 MB per file).
    const stored = id === 'runtime' ? await gzip(content) : content;
    files.push(new File([stored], STYLE_FILE_CHECKS[id].name, { type: mimeTypeOf(id) }));
  }
  for (const file of files) {
    await uploadToShopFiles(file, file.type, file.name, { fetchFn, wait });
  }
}

const mimeTypeOf = (id: StyleFileId): string =>
  id === 'runtime' ? 'application/gzip' : 'application/octet-stream';

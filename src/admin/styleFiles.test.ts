import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { sha256Hex } from '../styles/core';
import type { StyleSources } from '../styles/runner';
import { installStyleFiles, listInstalledStyleFiles, STYLE_FILE_IDS } from './styleFiles';

const GRAPHQL = 'shopify:admin/api/graphql.json';
const TARGET = 'https://shopify-staged-uploads.storage.googleapis.com/tmp/1';
const CDN = 'https://cdn.shopify.com/s/files/1/0001/files';

const bytes = (text: string) => new TextEncoder().encode(text);
const CONTENT = {
  runtime: bytes('runtime'),
  udnie: bytes('udnie'),
  sketch: bytes('sketch'),
  ink: bytes('ink'),
};

/** The app's own style files, with hashes for the test content. */
async function testSources(): Promise<StyleSources> {
  return {
    runtime: { url: '/assets/rt.wasm.gz', sha256: await sha256Hex(CONTENT.runtime), gzip: true },
    models: {
      udnie: { url: '/assets/udnie.onnx', sha256: await sha256Hex(CONTENT.udnie) },
      sketch: { url: '/assets/sketch.onnx', sha256: await sha256Hex(CONTENT.sketch) },
      ink: { url: '/assets/ink.onnx', sha256: await sha256Hex(CONTENT.ink) },
    },
  };
}

const NAMES = {
  runtime: 'wine-label-style-runtime-1.31.1.wasm.gz',
  udnie: 'wine-label-style-udnie-1.onnx',
  sketch: 'wine-label-style-sketch-1.onnx',
  ink: 'wine-label-style-ink-1.onnx',
};

interface Call {
  url: string;
  init: RequestInit | undefined;
  query?: string;
  variables?: Record<string, unknown>;
}

/**
 * A fake for the Admin API, the app's own files and Shopify's upload target. `inFiles`: the
 * names already in the shop's Files (with the name Shopify gave each).
 */
function fakeShop(inFiles: Record<string, string>, served: Record<string, Uint8Array>) {
  const calls: Call[] = [];
  let created = 0;
  const json = (data: unknown) => new Response(JSON.stringify({ data }), { status: 200 });
  const fetch = (url: string, init?: RequestInit): Promise<Response> => {
    if (url === GRAPHQL) {
      const { query, variables } = JSON.parse(
        typeof init?.body === 'string' ? init.body : '{}',
      ) as {
        query: string;
        variables: Record<string, unknown>;
      };
      calls.push({ url, init, query, variables });
      if (query.includes('files(')) {
        const wanted = String(variables.query).replace(/^filename:/, '');
        const nodes = Object.entries(inFiles)
          .filter(([name]) => name.startsWith(wanted.replace(/\.[^.]+(\.gz)?$/, '')))
          .map(([name, id]) => ({ id, url: `${CDN}/${name}?v=1` }));
        return Promise.resolve(json({ files: { nodes } }));
      }
      if (query.includes('stagedUploadsCreate')) {
        const input = (variables.input as { filename: string }[])[0];
        return Promise.resolve(
          json({
            stagedUploadsCreate: {
              stagedTargets: [
                { url: TARGET, resourceUrl: `${TARGET}/${input?.filename ?? ''}`, parameters: [] },
              ],
              userErrors: [],
            },
          }),
        );
      }
      if (query.includes('fileCreate')) {
        created++;
        return Promise.resolve(
          json({
            fileCreate: {
              files: [{ id: `gid://shopify/GenericFile/${String(created)}` }],
              userErrors: [],
            },
          }),
        );
      }
      if (query.includes('node(id')) {
        return Promise.resolve(
          json({ node: { fileStatus: 'READY', url: `${CDN}/file-${String(variables.id)}` } }),
        );
      }
      throw new Error(`unexpected query ${query}`);
    }
    calls.push({ url, init });
    if (url === TARGET) return Promise.resolve(new Response(null, { status: 201 }));
    const body = served[url];
    if (!body) return Promise.resolve(new Response(null, { status: 404 }));
    return Promise.resolve(new Response(Uint8Array.from(body).buffer, { status: 200 }));
  };
  return { fetch, calls };
}

const wait = () => Promise.resolve();

/** The bytes sent to Shopify's upload target, by file name. */
async function uploaded(calls: Call[]): Promise<Record<string, Uint8Array>> {
  const result: Record<string, Uint8Array> = {};
  for (const call of calls.filter((each) => each.url === TARGET)) {
    const file = (call.init?.body as FormData).get('file') as File;
    result[file.name] = new Uint8Array(await file.arrayBuffer());
  }
  return result;
}

describe('the photo styles\' files in the shop\'s Files (admin, AGENTS.md "Photo styles")', () => {
  it('knows the files: the runtime and a model per style', () => {
    expect(STYLE_FILE_IDS).toEqual(['runtime', 'udnie', 'sketch', 'ink']);
  });

  it('finds which files are installed, by their exact name (not a renamed copy)', async () => {
    const { fetch } = fakeShop(
      {
        [NAMES.runtime]: 'gid://shopify/GenericFile/1',
        // Shopify renames a second file of the same name: that is not the file the shop loads.
        'wine-label-style-udnie-1_0a1b2c3d.onnx': 'gid://shopify/GenericFile/2',
      },
      {},
    );
    expect(await listInstalledStyleFiles(fetch)).toEqual({
      runtime: true,
      udnie: false,
      sketch: false,
      ink: false,
    });
  });

  it('uploads only the missing files, each checked against its hash first', async () => {
    const sources = await testSources();
    const { fetch, calls } = fakeShop(
      // As in a shop that installed the styles before Sketch and Ink.
      { [NAMES.runtime]: 'gid://shopify/GenericFile/1', [NAMES.udnie]: 'gid://2' },
      { '/assets/sketch.onnx': CONTENT.sketch, '/assets/ink.onnx': CONTENT.ink },
    );
    await installStyleFiles(sources, { fetchFn: fetch, wait });
    expect(await uploaded(calls)).toEqual({
      [NAMES.sketch]: CONTENT.sketch,
      [NAMES.ink]: CONTENT.ink,
    });
    // The app's own files: GET without credentials.
    const reads = calls.filter((call) => call.url.startsWith('/assets/'));
    expect(reads.map((call) => [call.url, call.init?.credentials, call.init?.method])).toEqual([
      ['/assets/sketch.onnx', 'omit', 'GET'],
      ['/assets/ink.onnx', 'omit', 'GET'],
    ]);
    const staged = calls.filter((call) => call.query?.includes('stagedUploadsCreate'));
    expect(staged.map((call) => (call.variables?.input as unknown[])[0])).toEqual([
      expect.objectContaining({ filename: NAMES.sketch, resource: 'FILE', fileSize: '6' }),
      expect.objectContaining({ filename: NAMES.ink, resource: 'FILE', fileSize: '3' }),
    ]);
  });

  it('uploads the runtime gzipped, also when the server already unpacked it', async () => {
    const sources = await testSources();
    for (const served of [gzipSync(CONTENT.runtime), CONTENT.runtime]) {
      const { fetch, calls } = fakeShop(
        { [NAMES.udnie]: 'gid://2', [NAMES.sketch]: 'gid://3', [NAMES.ink]: 'gid://4' },
        { '/assets/rt.wasm.gz': Uint8Array.from(served) },
      );
      await installStyleFiles(sources, { fetchFn: fetch, wait });
      const sent = (await uploaded(calls))[NAMES.runtime];
      expect(sent?.slice(0, 2)).toEqual(Uint8Array.from([0x1f, 0x8b]));
      const unpacked = new Uint8Array(
        await new Response(
          new Blob([Uint8Array.from(sent ?? [])])
            .stream()
            .pipeThrough(new DecompressionStream('gzip')),
        ).arrayBuffer(),
      );
      expect(unpacked).toEqual(CONTENT.runtime);
    }
  });

  it('uploads nothing if a file does not match its hash', async () => {
    const sources = await testSources();
    const { fetch, calls } = fakeShop(
      {},
      {
        '/assets/rt.wasm.gz': gzipSync(CONTENT.runtime),
        '/assets/udnie.onnx': CONTENT.udnie,
        '/assets/sketch.onnx': bytes('replaced'),
        '/assets/ink.onnx': CONTENT.ink,
      },
    );
    await expect(installStyleFiles(sources, { fetchFn: fetch, wait })).rejects.toThrow(/hash/);
    expect(calls.filter((call) => call.url === TARGET)).toEqual([]);
  });
});

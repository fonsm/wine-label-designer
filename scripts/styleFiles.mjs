// Photo styles (docs/specs/editor.md, "Photo styles"): puts the style files into a build, under
// the names in src/styles/catalog.ts, and gives the app their addresses through the virtual
// module "virtual:style-files". The runtime's WebAssembly is stored gzipped (it is 28 MB
// unpacked, more than a static host or the shop's Files take per file); the browser unpacks it.
// Used by the standalone app and the admin page; the shop's popup gets the addresses from the
// shop (a later step), so the embedded build does not use this plugin.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { STYLE_RUNTIME_NOTICES_NAME } from './notices.mjs';

const MODULE = 'virtual:style-files';
/** The runtime's third-party notices, shipped with it (named in the app's licence notices). */
const RUNTIME_NOTICES = fileURLToPath(
  new URL('../src/styles/licenses/onnxruntime-ThirdPartyNotices.txt', import.meta.url),
);
const RESOLVED = '\0virtual:style-files';
const DEV_PREFIX = '/@style-files/';

/** The file names, as in src/styles/catalog.ts (checked by src/styles/catalog.test.ts). */
const NAMES = {
  runtime: (version) => `wine-label-style-runtime-${version}.wasm.gz`,
  udnie: () => 'wine-label-style-udnie-1.onnx',
  sketch: () => 'wine-label-style-sketch-1.onnx',
  ink: () => 'wine-label-style-ink-1.onnx',
};

/** Where each style file's content comes from (the runtime: unpacked, as installed). */
export function styleFileSourcePaths() {
  const require = createRequire(import.meta.url);
  const model = (id) => fileURLToPath(new URL(`../src/styles/models/${id}.onnx`, import.meta.url));
  return {
    runtime: require.resolve('onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm'),
    udnie: model('udnie'),
    sketch: model('sketch'),
    ink: model('ink'),
  };
}

/** The installed onnxruntime-web version (its package.json is not exported, so read it). */
export function runtimeVersion() {
  const wasm = styleFileSourcePaths().runtime;
  const packageJson = join(dirname(dirname(wasm)), 'package.json');
  return JSON.parse(readFileSync(packageJson, 'utf8')).version;
}

/** Each style file's name, and its bytes as they are served (the runtime gzipped), on demand. */
export function styleFiles() {
  const paths = styleFileSourcePaths();
  const version = runtimeVersion();
  return Object.fromEntries(
    Object.entries(paths).map(([id, path]) => {
      let bytes;
      return [
        id,
        {
          name: NAMES[id](version),
          bytes: () => {
            const content = readFileSync(path);
            return (bytes ??= id === 'runtime' ? gzipSync(content, { level: 9 }) : content);
          },
        },
      ];
    }),
  );
}

const RUNTIME_REFERENCE = 'new URL("ort-wasm-simd-threaded.jsep.wasm",import.meta.url)';

/**
 * The runtime's bundle names its WebAssembly with `new URL(…, import.meta.url)`, so a build
 * would copy that 28 MB file next to it. The app hands the runtime the checked bytes itself
 * (src/styles/runner.ts) and the runtime never loads the file, so the reference points to the
 * page instead and nothing is copied. For every build that contains the runtime, the shop's too.
 */
export function styleRuntimeReference() {
  return {
    name: 'wine-label-style-runtime-reference',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('/onnxruntime-web/dist/') || !code.includes(RUNTIME_REFERENCE)) return null;
      return {
        code: code.replaceAll(
          RUNTIME_REFERENCE,
          'new URL("ort-wasm-simd-threaded.jsep.wasm",self.location.href)',
        ),
        map: null,
      };
    },
  };
}

export function styleFilesPlugin() {
  let building = false;
  let assetsDir = 'assets';
  let files;
  const load = () => (files ??= styleFiles());
  return {
    name: 'wine-label-style-files',
    configResolved(config) {
      building = config.command === 'build';
      assetsDir = config.build.assetsDir;
    },
    resolveId(id) {
      return id === MODULE ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) return null;
      const entries = Object.entries(load()).map(([key, file]) => {
        if (!building) return `${JSON.stringify(key)}: ${JSON.stringify(DEV_PREFIX + file.name)}`;
        const ref = this.emitFile({
          type: 'asset',
          fileName: assetsDir ? `${assetsDir}/${file.name}` : file.name,
          source: file.bytes(),
        });
        return `${JSON.stringify(key)}: import.meta.ROLLUP_FILE_URL_${ref}`;
      });
      if (building)
        this.emitFile({
          type: 'asset',
          fileName: assetsDir
            ? `${assetsDir}/${STYLE_RUNTIME_NOTICES_NAME}`
            : STYLE_RUNTIME_NOTICES_NAME,
          source: readFileSync(RUNTIME_NOTICES),
        });
      return `export default { ${entries.join(', ')} };`;
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        if (!request.url?.startsWith(DEV_PREFIX)) return next();
        const name = request.url.slice(DEV_PREFIX.length);
        const file = Object.values(load()).find((entry) => entry.name === name);
        if (!file) return next();
        response.setHeader('Content-Type', 'application/octet-stream');
        response.end(file.bytes());
      });
    },
  };
}

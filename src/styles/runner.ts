// Runs a photo style's model in the browser with ONNX Runtime Web (docs/specs/editor.md,
// "Photo styles"). Loaded only when a shopper first opens "Style". Every file goes through
// readStyleFile (a GET without credentials, checked against its hash) before the runtime sees
// it: the runtime gets the WebAssembly and the model as bytes and loads nothing by itself.

import {
  fromModelOutput,
  padForModel,
  readStyleFile,
  toModelInput,
  type Fetcher,
  type RgbaPixels,
  type StyleFileCheck,
} from './core';
import type { StyleId } from './catalog';

export interface StyleFile extends StyleFileCheck {
  url: string;
}

export interface StyleSources {
  /** The runtime's WebAssembly (stored gzipped). */
  runtime: StyleFile;
  models: Readonly<Record<StyleId, StyleFile>>;
}

/** Where the model runs: the graphics card, or (only in the automated tests) the CPU. */
export type StyleBackend = 'webgpu' | 'wasm';

export interface StyleRunner {
  /** Loads and checks the runtime and the style's model (the first time only). */
  prepare: (style: StyleId) => Promise<void>;
  /** Styles the pixels; the result has the same size and keeps their transparency. */
  run: (style: StyleId, pixels: RgbaPixels) => Promise<ImageData>;
}

type Ort = typeof import('onnxruntime-web');
type Session = Awaited<ReturnType<Ort['InferenceSession']['create']>>;

export function createStyleRunner(
  sources: StyleSources,
  backend: StyleBackend,
  fetcher?: Fetcher,
): StyleRunner {
  let runtime: Promise<Ort> | undefined;
  const sessions = new Map<StyleId, Promise<Session>>();

  const loadRuntime = (): Promise<Ort> =>
    (runtime ??= (async () => {
      const [ort, wasm] = await Promise.all([
        import('onnxruntime-web'),
        readStyleFile(sources.runtime.url, sources.runtime, fetcher),
      ]);
      ort.env.wasm.wasmBinary = wasm.slice().buffer;
      // One thread and no proxy worker: the shop's page is not cross-origin isolated, and a
      // worker script from another origin (Shopify's CDN) would be blocked.
      ort.env.wasm.numThreads = 1;
      ort.env.wasm.proxy = false;
      ort.env.logLevel = 'error'; // the runtime's own messages: errors only
      return ort;
    })()).catch((error: unknown) => {
      runtime = undefined; // try again next time
      throw error;
    });

  const loadSession = (style: StyleId): Promise<Session> => {
    let session = sessions.get(style);
    if (!session) {
      session = (async () => {
        const [ort, model] = await Promise.all([
          loadRuntime(),
          readStyleFile(sources.models[style].url, sources.models[style], fetcher),
        ]);
        // Severity 3: only errors (its hints on where each step runs are written as console errors).
        return ort.InferenceSession.create(model, {
          executionProviders: [backend],
          logSeverityLevel: 3,
        });
      })();
      session.catch(() => sessions.delete(style));
      sessions.set(style, session);
    }
    return session;
  };

  return {
    async prepare(style) {
      await Promise.all([loadRuntime(), loadSession(style)]);
    },
    async run(style, pixels) {
      const [ort, session] = await Promise.all([loadRuntime(), loadSession(style)]);
      const padded = padForModel(pixels);
      const input = new ort.Tensor('float32', toModelInput(padded), [
        1,
        3,
        padded.height,
        padded.width,
      ]);
      const results = await session.run({ [session.inputNames[0] ?? 'input1']: input });
      const output = results[session.outputNames[0] ?? 'output1'];
      if (!output) throw new Error('The style model gave no output');
      const [, , returnedHeight, returnedWidth] = output.dims;
      if (
        returnedWidth === undefined ||
        returnedHeight === undefined ||
        returnedWidth < pixels.width ||
        returnedHeight < pixels.height
      ) {
        throw new Error('The style model returned a picture smaller than the photo');
      }
      const values = (await output.getData()) as Float32Array;
      output.dispose();
      input.dispose();
      const { width, height, data } = fromModelOutput(values, pixels, {
        width: returnedWidth,
        height: returnedHeight,
      });
      return new ImageData(data, width, height);
    },
  };
}

/**
 * Where styles can run: the graphics card if the browser has WebGPU, otherwise nowhere (the
 * owner's decision of 2026-12-17: no styles on the CPU). The automated tests may allow the CPU
 * (`allowCpu`), as their browser has no graphics card.
 */
export async function styleBackend(allowCpu = false): Promise<StyleBackend | undefined> {
  try {
    if ('gpu' in navigator && (await navigator.gpu.requestAdapter())) return 'webgpu';
  } catch {
    // No usable WebGPU.
  }
  return allowCpu ? 'wasm' : undefined;
}

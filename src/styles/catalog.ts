// The photo styles and their files (docs/specs/editor.md, "Photo styles"). The hashes are built
// into the app: a style file that does not match is refused (AGENTS.md, "Photo styles").
// The models are prepared from the ONNX model zoo's files with scripts/prepare-style-model.py.

/** The styles, in the order the panel shows them (after "Original"). */
export const STYLE_IDS = ['mosaic', 'udnie'] as const;
export type StyleId = (typeof STYLE_IDS)[number];

/** File names in the shop's Files and in the app's build, and the SHA-256 of their content. */
export const STYLE_FILE_CHECKS = {
  /** onnxruntime-web 1.31.1, ort-wasm-simd-threaded.jsep.wasm; stored gzipped, hash unpacked. */
  runtime: {
    name: 'wine-label-style-runtime-1.31.1.wasm.gz',
    sha256: '5ab8361783822d02a57d1e97cf2514bceb451a628f2b29ae0d7b6e618201ff8f',
    gzip: true,
  },
  mosaic: {
    name: 'wine-label-style-mosaic-1.onnx',
    sha256: 'ac0c965f921deadfe2a72a6bfc03e45b270f860ff36d99603f8c55c04872958c',
  },
  udnie: {
    name: 'wine-label-style-udnie-1.onnx',
    sha256: 'eb45728ee467b7ce2d0d4684879366aa17e80de16c8835a50e89b72900767fb6',
  },
} as const;

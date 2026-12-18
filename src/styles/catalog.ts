// The photo styles and their files (docs/specs/editor.md, "Photo styles"). The hashes are built
// into the app: a style file that does not match is refused (AGENTS.md, "Photo styles").
// The models are prepared with scripts/prepare-style-model.py (Udnie, from the ONNX model zoo) and
// scripts/prepare-drawing-model.py (Sketch and Ink, from the author's weights).

/** The styles, in the order the panel shows them (after "Original"). */
// Mosaic was left out (the project owner, 2026-12-17): its training picture is not cleared.
export const STYLE_IDS = ['udnie', 'sketch', 'ink'] as const;
export type StyleId = (typeof STYLE_IDS)[number];

/** A painting repaints the photo in colour; a drawing is black lines on a transparent background. */
export const STYLE_KINDS: Readonly<Record<StyleId, 'painting' | 'drawing'>> = {
  udnie: 'painting',
  sketch: 'drawing',
  ink: 'drawing',
};

/** File names in the shop's Files and in the app's build, and the SHA-256 of their content. */
export const STYLE_FILE_CHECKS = {
  /** onnxruntime-web 1.31.1, ort-wasm-simd-threaded.jsep.wasm; stored gzipped, hash unpacked. */
  runtime: {
    name: 'wine-label-style-runtime-1.31.1.wasm.gz',
    sha256: '5ab8361783822d02a57d1e97cf2514bceb451a628f2b29ae0d7b6e618201ff8f',
    gzip: true,
  },
  udnie: {
    name: 'wine-label-style-udnie-1.onnx',
    sha256: 'eb45728ee467b7ce2d0d4684879366aa17e80de16c8835a50e89b72900767fb6',
  },
  sketch: {
    name: 'wine-label-style-sketch-1.onnx',
    sha256: 'e06874b73f91a6d1b74b6cd141b1b3fd844a3cf58483562646b7aeb46d29cc55',
  },
  ink: {
    name: 'wine-label-style-ink-1.onnx',
    sha256: '0bdc1277e3ff5bf168904f4c525879d9307e67c5b5e3c8f0382fd3d53bf5150f',
  },
} as const;

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STYLE_FILE_CHECKS, STYLE_IDS } from './catalog';
import { runtimeVersion, styleFileSourcePaths } from '../../scripts/styleFiles.mjs';

const sha256 = (path: string): string =>
  createHash('sha256').update(readFileSync(path)).digest('hex');

describe('the photo style files', () => {
  it('offers Udnie, Sketch and Ink (the project owner, 2026-12-17 and 2026-12-18)', () => {
    // Mosaic was left out: its training picture is not cleared.
    expect(STYLE_IDS).toEqual(['udnie', 'sketch', 'ink']);
  });

  it('builds every file from a source whose hash is the one built into the app', () => {
    const paths = styleFileSourcePaths();
    expect(Object.keys(paths).sort()).toEqual(['ink', 'runtime', 'sketch', 'udnie']);
    for (const [id, path] of Object.entries(paths)) {
      expect(sha256(path), id).toBe(STYLE_FILE_CHECKS[id as keyof typeof STYLE_FILE_CHECKS].sha256);
    }
  });

  it('uses the runtime of the installed onnxruntime-web version', () => {
    expect(STYLE_FILE_CHECKS.runtime.name).toBe(
      `wine-label-style-runtime-${runtimeVersion()}.wasm.gz`,
    );
  });
});

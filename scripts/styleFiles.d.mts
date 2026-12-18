// Types for styleFiles.mjs, used by the Vite configs and src/styles/catalog.test.ts.
import type { Plugin } from 'vite';

type StyleFileId = 'runtime' | 'udnie' | 'sketch' | 'ink';

export function styleFileSourcePaths(): Record<StyleFileId, string>;
export function runtimeVersion(): string;
export function styleFiles(): Record<StyleFileId, { name: string; bytes: () => Uint8Array }>;
export function styleFilesPlugin(): Plugin;
export function styleRuntimeReference(): Plugin;

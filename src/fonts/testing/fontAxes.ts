// Test helper: the variation axes of a font file (TTF or WOFF2), read from its fvar table, without
// a font library: Node's own Brotli and the WOFF2 layout (https://www.w3.org/TR/WOFF2/).
import { brotliDecompressSync } from 'node:zlib';

/** WOFF2's table tags by their index (section 4.1). */
const KNOWN_TAGS =
  'cmap head hhea hmtx maxp name OS/2 post cvt fpgm glyf loca prep CFF VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill'
    .split(' ')
    .map((tag) => tag.padEnd(4, ' '));

function base128(bytes: Uint8Array, at: { offset: number }): number {
  let value = 0;
  for (let i = 0; i < 5; i++) {
    const byte = bytes[at.offset++] ?? 0;
    value = value * 128 + (byte & 0x7f);
    if ((byte & 0x80) === 0) return value;
  }
  throw new Error('bad UIntBase128');
}

const tagAt = (bytes: Uint8Array, offset: number) =>
  String.fromCharCode(...bytes.subarray(offset, offset + 4));

/** The fvar table's bytes, or null for a font without one. */
function fvarTable(file: Uint8Array): Uint8Array | null {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (tagAt(file, 0) !== 'wOF2') {
    const tables = view.getUint16(4);
    for (let i = 0; i < tables; i++) {
      const record = 12 + 16 * i;
      if (tagAt(file, record) !== 'fvar') continue;
      const offset = view.getUint32(record + 8);
      return file.subarray(offset, offset + view.getUint32(record + 12));
    }
    return null;
  }
  const tables = view.getUint16(12);
  const compressedLength = view.getUint32(20);
  const at = { offset: 48 };
  let streamOffset = 0;
  let found: { offset: number; length: number } | null = null;
  for (let i = 0; i < tables; i++) {
    const flags = file[at.offset++] ?? 0;
    let tag: string;
    if ((flags & 0x3f) === 0x3f) {
      tag = tagAt(file, at.offset);
      at.offset += 4;
    } else {
      tag = KNOWN_TAGS[flags & 0x3f] ?? '????';
    }
    const length = base128(file, at);
    const version = flags >> 6;
    const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0;
    const stored = transformed ? base128(file, at) : length;
    if (tag === 'fvar') found = { offset: streamOffset, length: stored };
    streamOffset += stored;
  }
  if (!found) return null;
  const data = brotliDecompressSync(file.subarray(at.offset, at.offset + compressedLength));
  return new Uint8Array(data.buffer, data.byteOffset + found.offset, found.length);
}

/** The font's variation axes (for example ["wght"]), empty for a static font. */
export function fontAxes(file: Uint8Array): string[] {
  const fvar = fvarTable(file);
  if (!fvar) return [];
  const view = new DataView(fvar.buffer, fvar.byteOffset, fvar.byteLength);
  const first = view.getUint16(4);
  const count = view.getUint16(8);
  const size = view.getUint16(10);
  return Array.from({ length: count }, (_, i) => tagAt(fvar, first + i * size));
}

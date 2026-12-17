import { describe, expect, it } from 'vitest';
import { STYLE_FILE_CHECKS } from '../styles/catalog';
import { shopStyleSources } from './styleSources';

const PAGE = 'https://shop.example/products/riesling';
const FILES = '//shop.example/cdn/shop/files';

/** The JSON the theme block writes with Liquid's file_url (AGENTS.md, "Photo styles"). */
const blockJson = (files: Record<string, unknown>) => JSON.stringify(files);
const ALL = {
  runtime: `${FILES}/wine-label-style-runtime-1.31.1.wasm.gz?v=17`,
  mosaic: `${FILES}/wine-label-style-mosaic-1.onnx?v=18`,
  udnie: 'https://cdn.shopify.com/s/files/1/0001/files/wine-label-style-udnie-1.onnx?v=19',
};

describe("shopStyleSources: the style files' addresses from the theme block", () => {
  it("takes the shop's files, with the hashes built into the app", () => {
    const warnings: string[] = [];
    expect(shopStyleSources(blockJson(ALL), PAGE, warnings)).toEqual({
      runtime: {
        url: 'https://shop.example/cdn/shop/files/wine-label-style-runtime-1.31.1.wasm.gz?v=17',
        ...STYLE_FILE_CHECKS.runtime,
      },
      models: {
        mosaic: {
          url: 'https://shop.example/cdn/shop/files/wine-label-style-mosaic-1.onnx?v=18',
          ...STYLE_FILE_CHECKS.mosaic,
        },
        udnie: { url: ALL.udnie, ...STYLE_FILE_CHECKS.udnie },
      },
    });
    expect(warnings).toEqual([]);
  });

  it('offers no styles without the script (the setting is off)', () => {
    const warnings: string[] = [];
    expect(shopStyleSources(null, PAGE, warnings)).toBeNull();
    expect(shopStyleSources('', PAGE, warnings)).toBeNull();
    expect(warnings).toEqual([]);
  });

  it("offers no styles, with a warning, if a file is missing or not one of the shop's files", () => {
    for (const files of [
      { ...ALL, udnie: undefined },
      { ...ALL, runtime: 'https://elsewhere.example/runtime.wasm.gz' },
      { ...ALL, mosaic: 'http://shop.example/cdn/shop/files/mosaic.onnx' },
      { ...ALL, mosaic: 7 },
    ]) {
      const warnings: string[] = [];
      expect(shopStyleSources(blockJson(files), PAGE, warnings)).toBeNull();
      expect(warnings.join(' ')).toContain('style');
    }
    const warnings: string[] = [];
    expect(shopStyleSources('{', PAGE, warnings)).toBeNull();
    expect(warnings.join(' ')).toContain('style');
  });

  it("never sends anything along: only Shopify's file version stays in an address", () => {
    const sources = shopStyleSources(
      blockJson({ ...ALL, mosaic: `${FILES}/wine-label-style-mosaic-1.onnx?customer=7#x` }),
      PAGE,
      [],
    );
    expect(sources?.models.mosaic.url).toBe(
      'https://shop.example/cdn/shop/files/wine-label-style-mosaic-1.onnx',
    );
  });
});

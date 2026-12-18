import { describe, expect, it } from 'vitest';
import { STYLE_FILE_CHECKS } from '../styles/catalog';
import { shopStyleSources } from './styleSources';

const PAGE = 'https://shop.example/products/riesling';
const FILES = '//shop.example/cdn/shop/files';

/** The JSON the theme block writes with Liquid's file_url (AGENTS.md, "Photo styles"). */
const blockJson = (files: Record<string, unknown>) => JSON.stringify(files);
const ALL = {
  runtime: `${FILES}/wine-label-style-runtime-1.31.1.wasm.gz?v=17`,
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
        udnie: { url: ALL.udnie, ...STYLE_FILE_CHECKS.udnie },
      },
    });
    expect(warnings).toEqual([]);
  });

  it('offers each style the block names, so an older block keeps the styles it knows', () => {
    const warnings: string[] = [];
    const sketch = `${FILES}/wine-label-style-sketch-1.onnx?v=20`;
    const ink = `${FILES}/wine-label-style-ink-1.onnx?v=21`;
    const all = shopStyleSources(blockJson({ ...ALL, sketch, ink }), PAGE, warnings);
    expect(Object.keys(all?.models ?? {})).toEqual(['udnie', 'sketch', 'ink']);
    expect(all?.models.sketch).toEqual({ url: `https:${sketch}`, ...STYLE_FILE_CHECKS.sketch });
    const older = shopStyleSources(blockJson(ALL), PAGE, warnings);
    expect(Object.keys(older?.models ?? {})).toEqual(['udnie']);
    expect(warnings).toEqual([]);
    // One wrong address: that style is left out with a warning, the others stay.
    const oneWrong = { ...ALL, sketch: 'https://elsewhere.example/sketch.onnx', ink };
    const rest = shopStyleSources(blockJson(oneWrong), PAGE, warnings);
    expect(Object.keys(rest?.models ?? {})).toEqual(['udnie', 'ink']);
    expect(warnings.join(' ')).toContain('sketch');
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
      { ...ALL, udnie: 'http://shop.example/cdn/shop/files/udnie.onnx' },
      { ...ALL, udnie: 7 },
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
      blockJson({ ...ALL, udnie: `${FILES}/wine-label-style-udnie-1.onnx?customer=7#x` }),
      PAGE,
      [],
    );
    expect(sources?.models.udnie?.url).toBe(
      'https://shop.example/cdn/shop/files/wine-label-style-udnie-1.onnx',
    );
  });
});

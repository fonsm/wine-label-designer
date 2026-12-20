// The label fonts in a real browser: what unit tests cannot measure.
import { FONTS, cssFontFamily } from '../src/fonts/fonts';
import { expect, test } from './fixtures';

// The editor, the 3D preview and the print PDF draw the same text at different pixel sizes
// (docs/specs/print-and-pdf.md, "Text"). A font with an optical size has narrower letters when
// larger, so its lines would break differently in print than on screen.
test('every label font has the same proportions at every size, so lines break alike', async ({
  page,
}) => {
  await page.goto('/');
  const families = FONTS.map(({ family }) => ({ family, css: cssFontFamily(family) }));
  const differing = await page.evaluate(async (fonts) => {
    const context = document.createElement('canvas').getContext('2d');
    if (!context) throw new Error('no 2d context');
    const text = 'Zur Hochzeit von Anna und Lukas am 14. Juni 2025';
    const found: string[] = [];
    for (const { family, css } of fonts) {
      for (const style of ['normal', 'italic']) {
        for (const weight of [400, 700]) {
          const font = (px: number) => `${style} ${String(weight)} ${String(px)}px ${css}`;
          if ((await document.fonts.load(font(16))).length === 0) throw new Error(`no ${family}`);
          const widths = [12, 16, 24, 32, 100].map((px) => {
            context.font = font(px);
            return context.measureText(text).width / px;
          });
          const spread = Math.max(...widths) / Math.min(...widths) - 1;
          // Half a percent: rounding in the browser, not another letter shape.
          if (spread > 0.005)
            found.push(`${family} ${style} ${String(weight)}: ${(100 * spread).toFixed(1)} %`);
        }
      }
    }
    return found;
  }, families);
  expect(differing).toEqual([]);
});

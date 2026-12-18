// Shared helpers for the Playwright tests.
import { expect, type Locator, type Page } from '@playwright/test';
import { createI18n } from '../src/i18n';
import { STYLES_ON_CPU_FOR_TESTS } from '../src/styles/testSwitch';

export const IMAGE_INPUT = 'input[type="file"][accept^="image/"]';
/** The editor's "Photo" button, in English or German. */
const PHOTO_BUTTON = new RegExp(
  `^(${(['en', 'de'] as const).map((language) => createI18n(language).t('editor:photo.title')).join('|')})$`,
);
export const DESIGN_INPUT = 'input[type="file"][accept=".json,application/json"]';

/**
 * An image drawn on a canvas in the browser: a gradient, or (`halves`) a dark left and a light
 * right half; optionally with an EXIF segment added.
 */
export interface CanvasSource {
  canvas: { type: string; width: number; height: number; pattern?: 'gradient' | 'halves' };
  /** A JPEG APP1 segment inserted right after the SOI marker. */
  exifApp1?: number[];
}
/** Raw bytes, zero-padded to `padTo` bytes. */
export interface BytesSource {
  bytes: number[];
  padTo?: number;
}
/** UTF-8 text, padded with spaces to `padTo` bytes. */
export interface TextSource {
  text: string;
  padTo?: number;
}
export type FileSource = CanvasSource | BytesSource | TextSource;

/**
 * Puts a file into a file input, like a file chosen by the user. The file is built inside the
 * browser (no Node Buffer needed). Returns the file's bytes for canvas sources, else [].
 */
export async function chooseFile(
  page: Page,
  inputSelector: string,
  name: string,
  mimeType: string,
  source: FileSource,
): Promise<number[]> {
  // Some controls load right after the editor (see Editor.tsx): wait until the field is there,
  // as a person would. The editor's photo field is in the "Photo" block (closed by default,
  // decided by the project owner, 2026-12-16): open it first, as a person would.
  const field = page.locator(inputSelector).first();
  if (inputSelector === IMAGE_INPUT) {
    const photoButton = page.getByRole('button', { name: PHOTO_BUTTON, exact: true });
    await field.or(photoButton).first().waitFor({ state: 'attached' });
    if ((await field.count()) === 0) await photoButton.click();
  }
  await field.waitFor({ state: 'attached' });
  return page.evaluate(
    async ({ inputSelector, name, mimeType, source }) => {
      let bytes: Uint8Array<ArrayBuffer>;
      if ('canvas' in source) {
        const { type, width, height } = source.canvas;
        const canvas = new OffscreenCanvas(width, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('no 2d context');
        if (source.canvas.pattern === 'halves') {
          ctx.fillStyle = '#202020';
          ctx.fillRect(0, 0, width, height);
          ctx.fillStyle = '#f0f0f0';
          ctx.fillRect(Math.ceil(width / 2), 0, width, height);
        } else {
          const gradient = ctx.createLinearGradient(0, 0, width, height);
          gradient.addColorStop(0, '#7b1e3a');
          gradient.addColorStop(1, '#f2e6c9');
          ctx.fillStyle = gradient;
          ctx.fillRect(0, 0, width, height);
        }
        const encoded = new Uint8Array(
          await (await canvas.convertToBlob({ type, quality: 0.9 })).arrayBuffer(),
        );
        bytes = source.exifApp1
          ? new Uint8Array([...encoded.subarray(0, 2), ...source.exifApp1, ...encoded.subarray(2)])
          : encoded;
      } else if ('text' in source) {
        const encoded = new TextEncoder().encode(source.text);
        bytes = new Uint8Array(Math.max(source.padTo ?? 0, encoded.length)).fill(0x20);
        bytes.set(encoded);
      } else {
        bytes = new Uint8Array(Math.max(source.padTo ?? 0, source.bytes.length));
        bytes.set(source.bytes);
      }

      // Also inside open shadow roots (the app embedded in a shop page, see embed.spec.ts).
      const roots: ParentNode[] = [
        document,
        ...[...document.querySelectorAll('*')].flatMap((element) =>
          element.shadowRoot ? [element.shadowRoot] : [],
        ),
      ];
      const input = roots
        .map((root) => root.querySelector<HTMLInputElement>(inputSelector))
        .find((found) => found !== null);
      if (!input) throw new Error(`file input not found: ${inputSelector}`);
      const transfer = new DataTransfer();
      transfer.items.add(new File([bytes], name, { type: mimeType }));
      input.files = transfer.files;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return 'canvas' in source ? Array.from(bytes) : [];
    },
    { inputSelector, name, mimeType, source },
  );
}

/**
 * Starts recording network requests and returns the list it fills. blob: and data: URLs are
 * ignored: they are in-memory and never leave the browser.
 */
export function recordNetworkRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on('request', (request) => {
    const { protocol } = new URL(request.url());
    if (protocol !== 'blob:' && protocol !== 'data:') requests.push(request.url());
  });
  return requests;
}

/** Takes a screenshot of the element and returns its PNG bytes (saved to path if given). */
export async function screenshotBytes(target: Locator, path?: string): Promise<Uint8Array> {
  // Playwright declares the result as Node's Buffer (a Uint8Array); it is narrowed to Uint8Array
  // here, in one place.
  // The text toolbar floats over the label; hidden here, so a screenshot shows the label only.
  const image: Uint8Array = await target.screenshot({
    path,
    style: '.floating-toolbar { visibility: hidden !important; }',
  });
  return image;
}

/** Whether two screenshots are byte-for-byte the same. */
export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/**
 * Keeps every Blob the page turns into a download URL, so tests can read downloaded files.
 * Call before page.goto().
 */
export async function captureDownloads(page: Page) {
  await page.addInitScript(() => {
    const kept: Blob[] = [];
    (window as unknown as { keptBlobs: Blob[] }).keptBlobs = kept;
    const original = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (object: Blob | MediaSource) => {
      if (object instanceof Blob) kept.push(object);
      return original(object);
    };
  });
}

export async function download(
  page: Page,
  button: string,
): Promise<{ name: string; bytes: Uint8Array }> {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: button }).click();
  const name = (await downloadPromise).suggestedFilename();
  const bytes = await page.evaluate(async () => {
    const blobs = (window as unknown as { keptBlobs: Blob[] }).keptBlobs;
    const last = blobs.at(-1);
    if (!last) throw new Error('no download blob');
    return Array.from(new Uint8Array(await last.arrayBuffer()));
  });
  return { name, bytes: new Uint8Array(bytes) };
}

/**
 * Opens the layers panel (collapsed by default, left of the label) if it is closed. Works on
 * the page and inside the shop's popup.
 */
export async function openLayers(page: Page): Promise<void> {
  const toggle = page.locator('.layers-toggle');
  await toggle.waitFor();
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
}

/**
 * Opens the properties panel (text, place, size, rotation, layer order) with the "Position"
 * button of the selected element's toolbar, unless it is open. The panel is hidden by default
 * (decided by the project owner, 2026-12-15). `root`: the page, or the shop popup's root.
 * The button is "Position" in German and English.
 */
export async function openProperties(root: Page | Locator): Promise<void> {
  const button = root.getByRole('toolbar').getByRole('button', { name: 'Position', exact: true });
  await button.waitFor();
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
}

const typingLabels = (['en', 'de'] as const).map((language) =>
  createI18n(language).t('editor:textOnLabel'),
);

/**
 * Replaces the selected text by typing on the label, as a user does: Enter on the label starts
 * typing, Escape ends it. (The properties have no Text field since 2026-12-15.)
 */
export async function typeOnLabel(page: Page, text: string): Promise<void> {
  await page.getByTestId('label-canvas').focus();
  await page.keyboard.press('Enter');
  const box = page.getByRole('textbox', {
    name: new RegExp(`^(${typingLabels.join('|')})$`),
  });
  await expect(box).toBeFocused();
  await box.fill(text);
  await box.press('Escape');
  await expect(box).toBeHidden();
}

const graphicsLabels = (['en', 'de'] as const).map((language) =>
  createI18n(language).t('editor:graphics.title'),
);

/**
 * Opens the graphics block with the editor's "Graphics" button, unless it is open. It is closed
 * by default (decided by the project owner, 2026-12-16). `root`: the page, or the shop popup.
 */
export async function openGraphics(root: Page | Locator): Promise<void> {
  const button = root.getByRole('button', {
    name: new RegExp(`^(${graphicsLabels.join('|')})$`),
  });
  await button.waitFor();
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
}

const templatesLabels = (['en', 'de'] as const).flatMap((language) => [
  createI18n(language).t('templates:title'),
  createI18n(language).t('templates:titleTemplatesOnly'),
]);

/**
 * Opens the templates block with the editor's "Templates and bottle" button ("Templates" where the
 * bottle is fixed), unless it is open. It is closed by default (decided by the project owner,
 * 2026-12-16). Not in the shop's popup, where step 1 is the template choice.
 */
export async function openTemplates(root: Page | Locator): Promise<void> {
  const button = root.locator('.editor-toolbar').getByRole('button', {
    name: new RegExp(`^(${templatesLabels.join('|')})$`),
  });
  await button.waitFor();
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
}

/** Opens "Filter" for the selected photo, if it is not open already (it opens by itself). */
export async function openFilter(filterButton: Locator): Promise<void> {
  await filterButton.waitFor();
  if ((await filterButton.getAttribute('aria-expanded')) !== 'true') await filterButton.click();
}

/** Hides WebGPU from the page (CI's browser has none; a Mac's Chrome may have it). */
export async function hideWebGpu(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined });
  });
}

/**
 * Photo styles on the CPU, the same on every machine (src/styles/testSwitch.ts). Call before
 * page.goto().
 */
export async function runStylesOnCpu(page: Page): Promise<void> {
  await page.addInitScript((flag) => {
    (window as unknown as Record<string, unknown>)[flag] = true;
  }, STYLES_ON_CPU_FOR_TESTS);
  await hideWebGpu(page);
}

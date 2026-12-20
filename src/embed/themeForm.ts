// The bridge to the shop theme's own product form (AGENTS.md, "Order upload"; tested in the
// development store with SHOPIFY-FORM-TEST.md and SHOPIFY-VARIANT-TEST.md).
//
// The app sends nothing itself. "Save label" attaches the label's print PDF to every product
// form of this product as a hidden file field, with its design file, design ID and template
// (tested with SHOPIFY-DESIGN-TEST.md), and selects the personalised variant in the theme's own
// picker. The theme's "Add to cart" then sends them to the shop's own cart.
//
// While the personalised variant is selected without a saved label, the field is required and
// empty, so the browser refuses to send the form (the guard). With any other variant, the
// field is disabled, so the PDF is never sent with it.
import type { LabelKind } from '../model/schema';
import type { LabelOrderConfig } from './blockConfig';
import { choiceOf, choiceOfValue, variantWithLabel, type LabelChoice } from './labelVariant';
import { PAPER_PROPERTY, PAPER_VALUES, type Paper } from './paper';

/**
 * The line item property that holds the PDF. The same in every language: the shop's Flow
 * workflow looks for exactly this name.
 */
export const LABEL_PROPERTY = 'Label PDF';
/** A fixed name, so the upload carries no user data besides the PDF itself. */
export const UPLOAD_FILE_NAME = 'wine-label.pdf';
/** Marks the app's own field in the theme's forms. */
const FIELD_ATTRIBUTE = 'data-wld-label-pdf';
/** Marks the app's paper field ("Papier": Matt or Glänzend) in a theme form. */
const PAPER_ATTRIBUTE = 'data-wld-paper';
/**
 * The design's line item properties. A name starting with "_" is hidden from the shopper by
 * Shopify (cart, checkout, emails) and shown to the shop owner at the order. The shop's Flow
 * workflow looks for exactly these names.
 */
export const DESIGN_PROPERTY = '_Label design';
export const DESIGN_ID_PROPERTY = '_Design ID';
export const TEMPLATE_PROPERTY = '_Label template';
/** "label" or "fullCover" (docs/specs/full-cover-label.md, "Order"). */
export const KIND_PROPERTY = '_Label kind';
/** A fixed name, as for the PDF. */
export const DESIGN_FILE_NAME = 'wine-label-design.json';
/** Marks the app's design fields in a theme form; the value says which one. */
const DESIGN_ATTRIBUTE = 'data-wld-design';
type DesignField = 'file' | 'id' | 'template' | 'kind';
const DESIGN_FIELDS: Readonly<Record<DesignField, string>> = {
  file: DESIGN_PROPERTY,
  id: DESIGN_ID_PROPERTY,
  template: TEMPLATE_PROPERTY,
  kind: KIND_PROPERTY,
};

/** The kind of label a variant needs: none for the original label. */
function kindOfChoice(choice: LabelChoice | null): LabelKind | null {
  if (choice === 'personalised') return 'label';
  if (choice === 'fullCover') return 'fullCover';
  return null;
}

/** The label a kind is ordered with: the personalised label or the full cover. */
export function choiceOfKind(kind: LabelKind): LabelChoice {
  return kind === 'fullCover' ? 'fullCover' : 'personalised';
}

/** The saved label's design, as it goes with the order. */
export interface OrderDesign {
  /** The design file, as "Save design file" writes it. */
  file: Uint8Array;
  designId: string;
  templateId: string;
  /** What was saved: a label or a full cover. It goes only with a variant of its own kind. */
  labelKind: LabelKind;
}
/** Themes update the form after a picker change, some only after loading the new variant. */
const RESYNC_DELAYS_MS = [0, 100, 500, 1500];
/**
 * A picker change counts as the shopper's own only this soon after their click, tap or key.
 * A theme script that clicks the picker later (say, to restore the variant) opens nothing.
 */
const USER_INPUT_WINDOW_MS = 1000;

export interface ThemeFormState {
  /** The product form's variant is one with a personalised label or a full cover. */
  personalised: boolean;
  /** Which of the two the variant needs; null for the original label. */
  kind: LabelKind | null;
  /**
   * A label is saved, and for a personalised variant, of the kind it needs: a saved label never
   * goes with the full cover's variant, nor a full cover with the label's.
   */
  saved: boolean;
}

const CART_ADD_PATH = /\/cart\/add\/?$/;

function isCartForm(form: HTMLFormElement): boolean {
  try {
    return CART_ADD_PATH.test(new URL(form.action, form.ownerDocument.baseURI).pathname);
  } catch {
    return false;
  }
}

function variantOf(form: HTMLFormElement): string {
  const field = form.elements.namedItem('id');
  if (field instanceof RadioNodeList) return field.value;
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) return field.value;
  return '';
}

function setVariant(form: HTMLFormElement, variantId: string): void {
  const field = form.elements.namedItem('id');
  if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) {
    field.value = variantId;
    field.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

export class ThemeForm {
  private pdf: File | null = null;
  private paper: Paper | null = null;
  private design: {
    file: File;
    designId: string;
    templateId: string;
    labelKind: LabelKind;
  } | null = null;
  private last: ThemeFormState = { personalised: false, kind: null, saved: false };
  private readonly listeners = new Set<(state: ThemeFormState) => void>();
  private readonly refusedListeners = new Set<() => void>();
  private readonly pickedListeners = new Set<(choice: LabelChoice) => void>();
  private timers: ReturnType<typeof setTimeout>[] = [];
  /** When the shopper last clicked, tapped or pressed a key (event time stamp). */
  private lastUserInput = Number.NEGATIVE_INFINITY;

  constructor(
    private readonly doc: Document,
    private readonly config: LabelOrderConfig,
    /** The browser's message when it refuses the form (translated). */
    private readonly requiredMessage: string,
  ) {}

  /**
   * The theme's product forms of this product (a page can have several, and other products').
   * Only forms that send to the shop's own cart, on the page's own origin: the PDF must never go
   * anywhere else (AGENTS.md, "Order upload").
   */
  forms(): HTMLFormElement[] {
    const ids = new Set(this.config.variants.map((variant) => variant.id));
    const origin = new URL(this.doc.baseURI).origin;
    return [...this.doc.querySelectorAll('form')].filter((form) => {
      let target: URL;
      try {
        target = new URL(form.action, this.doc.baseURI);
      } catch {
        return false;
      }
      return (
        target.origin === origin && CART_ADD_PATH.test(target.pathname) && ids.has(variantOf(form))
      );
    });
  }

  state(): ThemeFormState {
    const form = this.forms()[0];
    const kind = form === undefined ? null : this.kindOf(form);
    return { personalised: kind !== null, kind, saved: this.savedFor(kind) };
  }

  /** The kind of label the form's variant needs, or null (the original label). */
  private kindOf(form: HTMLFormElement): LabelKind | null {
    return kindOfChoice(choiceOf(this.config, variantOf(form)));
  }

  /** The saved label's kind, or null when none is saved. */
  savedKind(): LabelKind | null {
    return this.pdf === null ? null : (this.design?.labelKind ?? 'label');
  }

  /** A saved label that may go with a variant needing this kind (any, for the original label). */
  private savedFor(kind: LabelKind | null): boolean {
    if (this.pdf === null) return false;
    return kind === null || (this.design?.labelKind ?? 'label') === kind;
  }

  /** Watches the page, so the forms stay right whatever the theme changes. Returns a stop. */
  start(): () => void {
    const sync = () => {
      this.sync();
    };
    const userInput = (event: Event) => {
      if (event.isTrusted) this.lastUserInput = event.timeStamp;
    };
    // Some themes send the form without the browser's check (novalidate): refuse it here.
    const submitted = (event: SubmitEvent) => {
      this.sync();
      const { target } = event;
      if (!(target instanceof HTMLFormElement) || !this.forms().includes(target)) return;
      const kind = this.kindOf(target);
      if (kind === null || this.savedFor(kind)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      for (const listener of this.refusedListeners) listener();
    };
    const later = () => {
      this.syncSoon();
    };
    const changed = (event: Event) => {
      this.picked(event);
      this.syncSoon();
    };
    // Capture: before the browser checks the form for a click on its submit button.
    this.doc.addEventListener('click', sync, true);
    this.doc.addEventListener('submit', submitted, true);
    this.doc.addEventListener('pointerdown', userInput, true);
    this.doc.addEventListener('keydown', userInput, true);
    this.doc.addEventListener('change', changed, true);
    // A form reset empties the file field; it happens after this event, so sync a moment later.
    this.doc.addEventListener('reset', later, true);
    const observer = new MutationObserver(later);
    observer.observe(this.doc.body, { childList: true, subtree: true });
    this.sync();
    return () => {
      this.doc.removeEventListener('click', sync, true);
      this.doc.removeEventListener('submit', submitted, true);
      this.doc.removeEventListener('pointerdown', userInput, true);
      this.doc.removeEventListener('keydown', userInput, true);
      this.doc.removeEventListener('change', changed, true);
      this.doc.removeEventListener('reset', later, true);
      observer.disconnect();
      this.timers.forEach(clearTimeout);
    };
  }

  subscribe(listener: (state: ThemeFormState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Called when the shopper picks one of the label's values in the theme's picker. Only real
   * clicks or keys count, not the app's own choose() and not the theme's script.
   */
  onPicked(listener: (choice: LabelChoice) => void): () => void {
    this.pickedListeners.add(listener);
    return () => this.pickedListeners.delete(listener);
  }

  private picked(event: Event): void {
    const { target } = event;
    if (!event.isTrusted || event.timeStamp - this.lastUserInput > USER_INPUT_WINDOW_MS) return;
    if (!(target instanceof Element) || !this.isOurPicker(target)) return;
    let value: string | null = null;
    if (target instanceof HTMLInputElement && target.type === 'radio' && target.checked) {
      value = target.value;
    } else if (target instanceof HTMLSelectElement) {
      value = target.value;
    }
    const choice = value === null ? null : choiceOfValue(this.config, value);
    if (choice) for (const listener of this.pickedListeners) listener(choice);
  }

  /**
   * A picker of this product, not of another one on the page (a quick-add card, say): the
   * nearest part of the page around it that holds a cart form holds one of this product's.
   */
  private isOurPicker(picker: Element): boolean {
    const ours = this.forms();
    for (let part = picker.parentElement; part; part = part.parentElement) {
      const cartForms = [...part.querySelectorAll('form')].filter((form) => isCartForm(form));
      if (cartForms.length > 0) return cartForms.some((form) => ours.includes(form));
    }
    return false;
  }

  /** Called when the browser refused a form because the label is missing. */
  onRefused(listener: () => void): () => void {
    this.refusedListeners.add(listener);
    return () => this.refusedListeners.delete(listener);
  }

  /** Attaches the saved label's PDF, or removes it (null). */
  setPdf(bytes: Uint8Array | null): void {
    this.pdf =
      bytes === null
        ? null
        : new File([bytes as Uint8Array<ArrayBuffer>], UPLOAD_FILE_NAME, {
            type: 'application/pdf',
          });
    this.sync();
  }

  /** The saved label's design, sent with its PDF; null for none. */
  setDesign(design: OrderDesign | null): void {
    this.design =
      design === null
        ? null
        : {
            file: new File([design.file as Uint8Array<ArrayBuffer>], DESIGN_FILE_NAME, {
              type: 'application/json',
            }),
            designId: design.designId,
            templateId: design.templateId,
            labelKind: design.labelKind,
          };
    this.sync();
  }

  /** The saved label's paper, sent with it as the property "Papier"; null for none. */
  setPaper(paper: Paper | null): void {
    this.paper = paper;
    this.sync();
  }

  /** Selects the label's value in the theme's own picker, so the theme shows its price. */
  choose(choice: LabelChoice): void {
    const value =
      choice === 'personalised'
        ? this.config.personalisedValue
        : choice === 'fullCover'
          ? this.config.fullCoverValue
          : this.config.originalValue;
    if (value === undefined) return;
    const radio = [...this.doc.querySelectorAll<HTMLInputElement>('input[type="radio"]')].find(
      (input) => input.value === value && this.isOurPicker(input),
    );
    const select = [...this.doc.querySelectorAll('select')].find(
      (element) =>
        [...element.options].some((option) => option.value === value) && this.isOurPicker(element),
    );
    if (radio) {
      if (!radio.checked) radio.click();
    } else if (select) {
      select.value = value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      // No picker: set the forms' variant directly (the price shown may then be the old one).
      for (const form of this.forms()) {
        const wanted = variantWithLabel(this.config, variantOf(form), choice);
        if (wanted) setVariant(form, wanted);
      }
    }
    this.syncSoon();
  }

  private syncSoon(): void {
    this.timers.forEach(clearTimeout);
    this.timers = RESYNC_DELAYS_MS.map((delay) =>
      setTimeout(() => {
        this.sync();
      }, delay),
    );
  }

  /** Puts the app's field into every product form, in the state its variant needs. */
  sync(): void {
    const forms = this.forms();
    // A form the theme changed to another product or another destination loses the app's field
    // first, so the label is never sent with it.
    for (const field of this.doc.querySelectorAll<HTMLInputElement>(
      `input[${FIELD_ATTRIBUTE}], input[${PAPER_ATTRIBUTE}], input[${DESIGN_ATTRIBUTE}]`,
    )) {
      if (!field.form || !forms.includes(field.form)) field.remove();
    }
    for (const form of forms) {
      const field = this.fieldIn(form);
      const kind = this.kindOf(form);
      // The saved label goes only with a variant of its own kind.
      const pdf = kind !== null && this.savedFor(kind) ? this.pdf : null;
      if (kind !== null) {
        field.disabled = false;
        field.required = true;
        // Checks the field itself: a theme's form reset can empty it at any time.
        const current = field.files?.[0] ?? null;
        if (current !== pdf) {
          const transfer = new DataTransfer();
          if (pdf) transfer.items.add(pdf);
          field.files = transfer.files;
        }
        field.setCustomValidity(pdf ? '' : this.requiredMessage);
      } else {
        // Disabled fields are neither sent nor checked.
        field.disabled = true;
        field.required = false;
        field.setCustomValidity('');
      }
      // The paper goes with the personalised label only, once it is saved.
      const paper = this.paperFieldIn(form);
      paper.value = this.paper ? PAPER_VALUES[this.paper] : '';
      paper.disabled = !this.paper || !pdf;
      // The design goes with the saved label only, as the paper does.
      const designOn = this.design !== null && pdf !== null;
      const file = this.designFieldIn(form, 'file');
      const wanted = designOn ? (this.design?.file ?? null) : null;
      if ((file.files?.[0] ?? null) !== wanted) {
        const transfer = new DataTransfer();
        if (wanted) transfer.items.add(wanted);
        file.files = transfer.files;
      }
      file.disabled = !designOn;
      for (const [key, value] of [
        ['id', this.design?.designId],
        ['template', this.design?.templateId],
        ['kind', this.design?.labelKind],
      ] as const) {
        const field = this.designFieldIn(form, key);
        field.value = value ?? '';
        field.disabled = !designOn;
      }
    }
    const next = this.state();
    if (
      next.personalised !== this.last.personalised ||
      next.kind !== this.last.kind ||
      next.saved !== this.last.saved
    ) {
      this.last = next;
      for (const listener of this.listeners) listener(next);
    }
  }

  private designFieldIn(form: HTMLFormElement, key: DesignField): HTMLInputElement {
    const existing = form.querySelector<HTMLInputElement>(`input[${DESIGN_ATTRIBUTE}="${key}"]`);
    if (existing) return existing;
    const field = this.doc.createElement('input');
    field.type = key === 'file' ? 'file' : 'hidden';
    field.name = `properties[${DESIGN_FIELDS[key]}]`;
    field.setAttribute(DESIGN_ATTRIBUTE, key);
    if (key === 'file') {
      field.hidden = true;
      field.tabIndex = -1;
    }
    form.append(field);
    return field;
  }

  private paperFieldIn(form: HTMLFormElement): HTMLInputElement {
    const existing = form.querySelector<HTMLInputElement>(`input[${PAPER_ATTRIBUTE}]`);
    if (existing) return existing;
    const field = this.doc.createElement('input');
    field.type = 'hidden';
    field.name = `properties[${PAPER_PROPERTY}]`;
    field.setAttribute(PAPER_ATTRIBUTE, '');
    form.append(field);
    return field;
  }

  private fieldIn(form: HTMLFormElement): HTMLInputElement {
    const existing = form.querySelector<HTMLInputElement>(`input[${FIELD_ATTRIBUTE}]`);
    if (existing) return existing;
    const field = this.doc.createElement('input');
    field.type = 'file';
    field.name = `properties[${LABEL_PROPERTY}]`;
    field.setAttribute(FIELD_ATTRIBUTE, '');
    field.tabIndex = -1;
    field.setAttribute('aria-hidden', 'true');
    // Visually hidden but not `hidden`, so the browser can show its message next to it.
    Object.assign(field.style, {
      position: 'absolute',
      width: '1px',
      height: '1px',
      margin: '0',
      padding: '0',
      border: '0',
      opacity: '0',
      overflow: 'hidden',
      pointerEvents: 'none',
    });
    field.addEventListener('invalid', () => {
      for (const listener of this.refusedListeners) listener();
    });
    form.append(field);
    return field;
  }
}

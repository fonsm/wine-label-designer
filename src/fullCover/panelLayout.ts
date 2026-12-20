// Where everything on a full cover's fixed panel goes (docs/specs/full-cover-label.md, "The
// panel's layout"): a pure calculation in millimetres from the panel's top left corner, shared by
// the editor, the preview and the PDF (drawPanel.ts draws it). The type is never shrunk to make the
// text fit: what does not fit is a problem, and the full cover is not offered.
import type { FullCover, LabelSize } from '../print/geometry';
import { LABEL_WORDS } from './labelWords';
import { NUTRIENT_NAMES, NUTRIENTS, type LabelLanguage, type WineInfo } from './wineInfo';

const ptToMm = (pt: number) => (pt * 25.4) / 72;

export interface PanelFont {
  family: 'Inter' | 'Outfit';
  weight: number;
  sizeMm: number;
}

/** Width of a text in mm, without letter spacing (a canvas measures it in the browser). */
export type MeasurePanelText = (text: string, font: PanelFont) => number;

export interface PanelText extends PanelFont {
  text: string;
  /** Left edge and baseline. */
  x: number;
  baseline: number;
  /** Extra space after every letter, as a share of the type's size. */
  letterSpacingEm: number;
}

export interface PanelRule {
  x: number;
  y: number;
  widthMm: number;
  strong: boolean;
}

export interface PanelLayout {
  size: LabelSize;
  /** The white box. */
  box: FullCover['legalBox'];
  texts: PanelText[];
  rules: PanelRule[];
  /** The wine's name in large type, centred on this point and turned to read upwards. */
  spine: PanelFont & { text: string; centerX: number; centerY: number };
}

/** The smallest type on the panel: its small letters are about 1.23 mm high (the law asks 1.2). */
const MIN_TYPE_PT = 6.75;
const inter = (pt: number, weight = 400): PanelFont => ({
  family: 'Inter',
  weight,
  sizeMm: ptToMm(pt),
});
const outfit = (pt: number): PanelFont => ({
  family: 'Outfit',
  weight: 800,
  sizeMm: ptToMm(pt),
});
const BOLD = 700;
const PRODUCER = inter(MIN_TYPE_PT, 600);
const PRODUCER_SPACING_EM = 0.14;
const WINE_NAME = outfit(12);
const CATEGORY = inter(7.5);
const ALCOHOL = outfit(13.5);
const ALLERGENS = inter(8.25, BOLD);
const DETAILS = inter(7.1);
const NUTRITION_TITLE = inter(7.1, BOLD);

/** Line height as a share of the type's size: for names and numbers, and for running text. */
const TIGHT = 1.2;
const RUNNING = 1.4;
/** The height of capitals as a share of the type's size: they stand in the middle of the line. */
const CAP_HEIGHT = { Inter: 0.73, Outfit: 0.7 } as const;

/** The legal box's padding and the gaps between its parts, in mm. */
const PADDING_X = 3.7;
const PADDING_Y = 3.2;
const SMALL_GAP = 0.8;
const GAP = 1.7;
const ALCOHOL_GAP = 4.2;
const COLUMN_GAP = 3;
/** The ingredients' share of the width; the nutrition table gets the rest. */
const INGREDIENTS_SHARE = 0.8 / (0.8 + 1.2);
const ROW_PADDING = 0.25;
const DAVON_INDENT = 2.1;
const VALUE_GAP = 2;

/** The spine: a 20 mm strip, 1 mm from the panel's right edge. */
const SPINE_CENTER_FROM_RIGHT = 11;
const SPINE_MAX_TYPE = 16.4;
const SPINE_HEIGHT_SHARE = 0.8;

/** A word, or a part of one that a line may end after ("Bernkastel-"): pieces of text by weight. */
interface Word {
  pieces: { text: string; weight: number }[];
  spaceBefore: boolean;
}

/** Splits a text into words; `weightOf` picks each piece's weight (allergens are bold). */
function words(text: string, weightOf: (word: string) => number): Word[] {
  return text.split(/\s+/).flatMap((whole) =>
    whole
      .split(/(?<=\p{L}[-–/])(?=\p{L})/u)
      .filter((part) => part !== '')
      .map((part, index) => ({
        spaceBefore: index === 0,
        pieces: part
          .split(/(\p{L}+)/u)
          .filter((piece) => piece !== '')
          .map((piece) => ({ text: piece, weight: weightOf(piece) })),
      })),
  );
}

/** A problem with the text, found deep in the layout: ends it (layoutPanel returns it). */
class DoesNotFit extends Error {}

type Run = Pick<PanelText, 'text' | 'weight' | 'x'>;

/** Breaks words into lines of at most `width`; runs of the same weight stay together. */
function breakLines(
  all: readonly Word[],
  width: number,
  font: PanelFont,
  measure: MeasurePanelText,
): Run[][] {
  const runsOf = (line: readonly Word[]): { runs: Run[]; width: number } => {
    const joined: { text: string; weight: number }[] = [];
    line.forEach((word, index) => {
      word.pieces.forEach((piece, position) => {
        const space = index > 0 && position === 0 && word.spaceBefore ? ' ' : '';
        const last = joined.at(-1);
        if (last?.weight === piece.weight) last.text += space + piece.text;
        else {
          if (last) last.text += space;
          joined.push({ ...piece });
        }
      });
    });
    let x = 0;
    const runs = joined.map((run) => {
      const placed = { ...run, x };
      x += measure(run.text, { ...font, weight: run.weight });
      return placed;
    });
    return { runs, width: x };
  };

  const lines: Run[][] = [];
  let line: Word[] = [];
  for (const word of all) {
    if (line.length > 0 && runsOf([...line, word]).width > width) {
      lines.push(runsOf(line).runs);
      line = [];
    }
    line.push(word);
    if (line.length === 1 && runsOf(line).width > width) {
      const text = word.pieces.map((piece) => piece.text).join('');
      throw new DoesNotFit(`"${text}" is too wide for its ${width.toFixed(1)} mm in the legal box`);
    }
  }
  if (line.length > 0) lines.push(runsOf(line).runs);
  return lines;
}

/** The panel's layout, or why the text does not fit on it (for the console). */
export function layoutPanel(
  cover: FullCover,
  wine: WineInfo,
  language: LabelLanguage,
  measure: MeasurePanelText,
): { layout: PanelLayout } | { problem: string } {
  try {
    return { layout: layoutText(cover, wine, language, measure) };
  } catch (error) {
    if (error instanceof DoesNotFit) return { problem: error.message };
    throw error;
  }
}

function layoutText(
  cover: FullCover,
  wine: WineInfo,
  language: LabelLanguage,
  measure: MeasurePanelText,
): PanelLayout {
  const { legalBox: box } = cover;
  const fixed = LABEL_WORDS[language];
  const left = box.x + PADDING_X;
  const width = box.widthMm - 2 * PADDING_X;
  const texts: PanelText[] = [];
  const rules: PanelRule[] = [];

  const lineHeight = (font: PanelFont, leading: number) => font.sizeMm * leading;
  /** The baseline of a line whose top is at y: capitals stand in its middle. */
  const baseline = (y: number, font: PanelFont, leading: number) =>
    y + (lineHeight(font, leading) + CAP_HEIGHT[font.family] * font.sizeMm) / 2;
  /** One line that is not broken; returns its width. */
  const single = (text: string, font: PanelFont, x: number, y: number, leading: number) => {
    texts.push({ ...font, text, x, baseline: baseline(y, font, leading), letterSpacingEm: 0 });
    return measure(text, font);
  };
  /** Text broken into lines from y down; returns where it ends. */
  const paragraph = (
    content: readonly Word[],
    font: PanelFont,
    at: { x: number; y: number; width: number },
    leading = RUNNING,
  ): number => {
    const lines = breakLines(content, at.width, font, measure);
    lines.forEach((runs, index) => {
      const y = at.y + index * lineHeight(font, leading);
      for (const run of runs) {
        texts.push({
          ...font,
          weight: run.weight,
          text: run.text,
          x: at.x + run.x,
          baseline: baseline(y, font, leading),
          letterSpacingEm: 0,
        });
      }
    });
    return at.y + lines.length * lineHeight(font, leading);
  };
  const plain = (text: string, font: PanelFont) => words(text, () => font.weight);
  const rule = (x: number, y: number, widthMm: number, strong = false) => {
    rules.push({ x, y, widthMm, strong });
  };

  // The names.
  let y = box.y + PADDING_Y;
  if (wine.producer !== null) {
    const text = wine.producer.toLocaleUpperCase(language);
    const spaced = measure(text, PRODUCER) + text.length * PRODUCER_SPACING_EM * PRODUCER.sizeMm;
    if (spaced > width) throw new DoesNotFit(`"${text}" is too wide for the legal box`);
    texts.push({
      ...PRODUCER,
      text,
      x: left,
      baseline: baseline(y, PRODUCER, TIGHT),
      letterSpacingEm: PRODUCER_SPACING_EM,
    });
    y += lineHeight(PRODUCER, TIGHT) + SMALL_GAP / 2;
  }
  y = paragraph(plain(wine.wineName, WINE_NAME), WINE_NAME, { x: left, y, width }, TIGHT);
  y += SMALL_GAP;

  // What it is and where it comes from.
  const category = wine.pdoPgi === null ? wine.category : `${wine.category} · ${wine.pdoPgi}`;
  y = paragraph(plain(category, CATEGORY), CATEGORY, { x: left, y, width });
  y = paragraph(plain(wine.origin, CATEGORY), CATEGORY, { x: left, y, width });
  y += GAP;

  // Alcohol, volume and allergens in one field of vision.
  let x = left;
  x += single(fixed.alcohol(wine.alcohol), ALCOHOL, x, y, TIGHT) + ALCOHOL_GAP;
  x += single(`${String(wine.volumeMl)} ml`, ALCOHOL, x, y, TIGHT) + ALCOHOL_GAP;
  if (x - ALCOHOL_GAP > left + width)
    throw new DoesNotFit('alcohol and volume are too wide for the legal box');
  const alcoholBaseline = baseline(y, ALCOHOL, TIGHT);
  y += lineHeight(ALCOHOL, TIGHT);
  if (x + measure(wine.allergens, ALLERGENS) <= left + width) {
    texts.push({
      ...ALLERGENS,
      text: wine.allergens,
      x,
      baseline: alcoholBaseline,
      letterSpacingEm: 0,
    });
  } else {
    y = paragraph(plain(wine.allergens, ALLERGENS), ALLERGENS, {
      x: left,
      y: y + SMALL_GAP / 2,
      width,
    });
  }
  y += GAP;
  rule(left, y, width);
  y += GAP;

  // Two columns: ingredients and nutrition.
  const ingredientsWidth = (width - COLUMN_GAP) * INGREDIENTS_SHARE;
  const ingredients = [
    ...words(fixed.ingredients, () => BOLD),
    ...words(wine.ingredients, (word) => (fixed.allergen.test(word) ? BOLD : DETAILS.weight)),
  ];
  const ingredientsEnd = paragraph(ingredients, DETAILS, { x: left, y, width: ingredientsWidth });

  const tableX = left + ingredientsWidth + COLUMN_GAP;
  const tableWidth = width - ingredientsWidth - COLUMN_GAP;
  let row = paragraph(plain(fixed.nutrition, NUTRITION_TITLE), NUTRITION_TITLE, {
    x: tableX,
    y,
    width: tableWidth,
  });
  row += ROW_PADDING;
  rule(tableX, row, tableWidth, true);
  NUTRIENTS.forEach((nutrient, index) => {
    const name = NUTRIENT_NAMES[language][nutrient];
    const isPart = nutrient === 'saturatedFat' || nutrient === 'sugars';
    // A "davon" row belongs to the row above it: no rule between them.
    if (index > 0 && !isPart) rule(tableX, row, tableWidth);
    const indent = isPart ? DAVON_INDENT : 0;
    const value = wine.nutrition[nutrient];
    const valueWidth = measure(value, DETAILS);
    const top = row + ROW_PADDING;
    const nameWidth = tableWidth - valueWidth - VALUE_GAP - indent;
    if (nameWidth <= 0) throw new DoesNotFit(`"${value}" is too wide for the nutrition table`);
    const end = paragraph(plain(name, DETAILS), DETAILS, {
      x: tableX + indent,
      y: top,
      width: nameWidth,
    });
    const valueTop = (top + end - lineHeight(DETAILS, RUNNING)) / 2;
    single(value, DETAILS, tableX + tableWidth - valueWidth, valueTop, RUNNING);
    row = end + ROW_PADDING;
  });
  rule(tableX, row, tableWidth, true);
  y = Math.max(ingredientsEnd, row) + GAP;

  for (const extra of [wine.sugarContent, wine.minimumDurability]) {
    if (extra !== null) y = paragraph(plain(extra, DETAILS), DETAILS, { x: left, y, width });
  }

  // The bottler, at the bottom of the box.
  const bottler = plain(`${fixed.bottledBy} ${wine.bottler}`, DETAILS);
  const bottlerLines = breakLines(bottler, width, DETAILS, measure).length;
  const bottom = box.y + box.heightMm - PADDING_Y;
  const bottlerTop = bottom - bottlerLines * lineHeight(DETAILS, RUNNING);
  const bottlerRule = bottlerTop - SMALL_GAP;
  if (y > bottlerRule) {
    throw new DoesNotFit(
      `the text is ${(y - bottlerRule).toFixed(1)} mm too high for the legal box (shorten the ingredients or other details)`,
    );
  }
  rule(left, bottlerRule, width);
  paragraph(bottler, DETAILS, { x: left, y: bottlerTop, width });

  return {
    size: { widthMm: cover.panelWidthMm, heightMm: cover.heightMm },
    box,
    texts,
    rules,
    spine: layoutSpine(cover, wine.spineText, measure),
  };
}

function layoutSpine(
  cover: FullCover,
  text: string,
  measure: MeasurePanelText,
): PanelLayout['spine'] {
  const widest = { ...outfit(1), sizeMm: SPINE_MAX_TYPE };
  const room = SPINE_HEIGHT_SHARE * cover.heightMm;
  const sizeMm = Math.min(SPINE_MAX_TYPE, (SPINE_MAX_TYPE * room) / measure(text, widest));
  if (sizeMm < ptToMm(MIN_TYPE_PT))
    throw new DoesNotFit('wine_info.spine_text is too long for the label');
  return {
    ...widest,
    sizeMm,
    text,
    centerX: cover.panelWidthMm - SPINE_CENTER_FROM_RIGHT,
    centerY: cover.heightMm / 2,
  };
}

// The label's paper, chosen in the popup's last step (the owner's plan, 2026-12-04): matt or
// glossy, no extra charge. It goes with the order as a line item property in German, whatever
// the shop's language (decided by the project owner): "Papier: Matt" or "Papier: Glänzend".
import type { PaperFinish } from '../preview/scene';

export type Paper = PaperFinish;

export const PAPERS: readonly Paper[] = ['matt', 'glossy'];

export const DEFAULT_PAPER: Paper = 'matt';

/** The line item property's name and values on the order. */
export const PAPER_PROPERTY = 'Papier';
export const PAPER_VALUES: Readonly<Record<Paper, string>> = {
  matt: 'Matt',
  glossy: 'Glänzend',
};

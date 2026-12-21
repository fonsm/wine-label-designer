// A full cover that can be made: its size fits the bottle and the wine's details are complete.
import type { FullCover } from '../print/geometry';
import type { LabelLanguage, WineInfo } from './wineInfo';

export interface FullCoverOffer extends FullCover {
  /** The product's mandatory details, for the fixed panel. */
  wine: WineInfo;
  /** The language of the words the app adds to the panel. */
  labelLanguage: LabelLanguage;
}

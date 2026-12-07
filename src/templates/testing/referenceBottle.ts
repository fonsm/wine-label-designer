// The Bordeaux bottle the app had until 2026-12-07, kept as test data (not offered): the only
// shape with a straight, cylindrical neck, so the straight collar strip stays tested for future
// bottles like it.
import { bottleFromParams, type BottleShape } from '../bottles';
import params from './bordeaux-750.json';

export function referenceBordeaux(): BottleShape {
  return bottleFromParams(params);
}

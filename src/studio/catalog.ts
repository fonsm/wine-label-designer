// The label studio's candidates: every version in design-studio/candidates/<id>/v<n>/, with its
// design (design.json) and metadata (candidate.json). Read with Vite's import.meta.glob, so it
// works in Vitest and on the render page (src/studio/render.html), never in the app's build.
import type { Design } from '../model/schema';
import type { Candidate } from './candidate';

export interface CandidateVersion {
  /** The version's folder, relative to the repository: design-studio/candidates/<id>/v<n>. */
  dir: string;
  design: Design;
  candidate: Candidate;
}

const designs = import.meta.glob<Design>('../../design-studio/candidates/*/v*/design.json', {
  eager: true,
  import: 'default',
});
const candidates = import.meta.glob<Candidate>(
  '../../design-studio/candidates/*/v*/candidate.json',
  { eager: true, import: 'default' },
);

const dirOf = (path: string) => path.replace(/^\.\.\/\.\.\//, '').replace(/\/[^/]+$/, '');

/** Every candidate version that has both files, sorted by folder. */
export function candidateVersions(): CandidateVersion[] {
  const metas = new Map(Object.entries(candidates).map(([path, data]) => [dirOf(path), data]));
  return Object.entries(designs)
    .map(([path, design]) => ({ dir: dirOf(path), design, candidate: metas.get(dirOf(path)) }))
    .filter((entry): entry is CandidateVersion => entry.candidate !== undefined)
    .sort((a, b) => a.dir.localeCompare(b.dir));
}

/** Folders that have only one of the two files (an unfinished or broken candidate). */
export function incompleteDirs(): string[] {
  const a = new Set(Object.keys(designs).map(dirOf));
  const b = new Set(Object.keys(candidates).map(dirOf));
  return [...a, ...b].filter((dir) => !a.has(dir) || !b.has(dir)).sort();
}

/** The newest version of each candidate. */
export function latestVersions(): CandidateVersion[] {
  const latest = new Map<string, CandidateVersion>();
  for (const entry of candidateVersions()) {
    const current = latest.get(entry.candidate.id);
    if (!current || current.candidate.version < entry.candidate.version)
      latest.set(entry.candidate.id, entry);
  }
  return [...latest.values()];
}

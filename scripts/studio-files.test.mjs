// The label studio's local folders: what stays on the owner's computer and never goes into the
// repository (AGENTS.md, "Template ideas"; design-studio/rules.md, rule 10).
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

/** Whether git ignores this path (git check-ignore exits 0 for an ignored path, 1 otherwise). */
function ignored(path) {
  try {
    execFileSync('git', ['check-ignore', '--quiet', '--no-index', path]);
    return true;
  } catch {
    return false;
  }
}

describe('the label studio keeps local material out of the repository', () => {
  it("keeps the owner's moodboard pictures local, but not the folder's README", () => {
    for (const picture of ['card.png', 'label.jpg', 'notes.md', 'sub/photo.webp']) {
      expect(ignored(`design-studio/moodboard/${picture}`), picture).toBe(true);
    }
    expect(ignored('design-studio/moodboard/README.md')).toBe(false);
  });

  it('keeps the previews with the sample photo local: it shows people (LICENSES.md)', () => {
    expect(ignored('design-studio/candidates/galerie/v1/preview-photo.png')).toBe(true);
    expect(ignored('design-studio/candidates/galerie/v1/preview.png')).toBe(false);
  });

  it("keeps the shop mode's work folder local", () => {
    expect(ignored('design-studio/shop/inbox.json')).toBe(true);
  });
});

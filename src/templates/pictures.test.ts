import { describe, expect, it } from 'vitest';
import licenses from '../../LICENSES.md?raw';
import { licensedPictures } from './pictures';

const markdown = `# Licenses

## Fonts

| \`classic/photo\` | not a picture section |

## Template pictures

| Picture | Files | Source | License | Attribution |
| --- | --- | --- | --- | --- |
| Vineyard at dusk | \`nocturne/vineyard\`, \`autumn/leaves-1\` | Photo by the owner | CC0 | Not required |

## Textures

| \`modern/texture\` | other section |
`;

describe('licensedPictures', () => {
  it('lists the pictures named in the "Template pictures" section only', () => {
    expect([...licensedPictures(markdown)].sort()).toEqual([
      'autumn/leaves-1',
      'nocturne/vineyard',
    ]);
  });

  it('is empty without that section', () => {
    expect(licensedPictures('# Licenses\n\n`a/b`\n').size).toBe(0);
  });

  it('finds the section in LICENSES.md', () => {
    expect(licenses).toContain('## Template pictures');
    expect(licensedPictures(licenses)).toBeInstanceOf(Set);
  });
});

import { describe, expect, it } from 'vitest';
import {
  DESIGNS_TO_DELETE,
  fileNameOfUrl,
  isDesignFileName,
  matchingFileIds,
  parseDeletionList,
  remainingEntries,
  serializeDeletionList,
  type DeletionEntry,
} from './deletion';

const ID_A = 'ff02686e-76e2-4a36-886b-4fe49b570bf1';
const ID_B = 'aa0a2223-4174-41a2-8129-6b243b6f77ac';
const FILE_A = `order-1022-design-${ID_A}.json`;
const FILE_B = `order-1020-design-${ID_B}.json`;

const removed: DeletionEntry = { file: FILE_A, reason: 'removed', date: '2026-12-14' };
const older: DeletionEntry = { file: FILE_B, reason: 'older version', date: '2026-12-15' };

describe('the list "Designs to delete" (filled by the Flow workflows)', () => {
  it('is the one entry the workflows write', () => {
    expect(DESIGNS_TO_DELETE).toEqual({ type: 'designs_to_delete', handle: 'designs-to-delete' });
  });

  it('reads the entries as the workflows store them', () => {
    expect(parseDeletionList(JSON.stringify([removed, older]))).toEqual([removed, older]);
  });

  it('is empty when there is no list yet, or it is empty', () => {
    expect(parseDeletionList(null)).toEqual([]);
    expect(parseDeletionList('')).toEqual([]);
    expect(parseDeletionList('[]')).toEqual([]);
  });

  it('is empty when the field holds no JSON list', () => {
    expect(parseDeletionList('not json')).toEqual([]);
    expect(parseDeletionList('{"file":"x"}')).toEqual([]);
  });

  it('skips entries that are not a design file, so nothing else can ever be deleted', () => {
    const list = [
      removed,
      { file: 'order-1022-label.pdf', reason: 'removed', date: '2026-12-14' },
      { file: 'logo.svg', reason: 'removed', date: '2026-12-14' },
      { file: `../order-1022-design-${ID_A}.json`, reason: 'removed', date: '2026-12-14' },
      { file: FILE_B, reason: 'something else', date: '2026-12-14' },
      { file: FILE_B, reason: 'removed', date: 'yesterday' },
      'order-1020',
    ];
    expect(parseDeletionList(JSON.stringify(list))).toEqual([removed]);
  });

  it('lists a file only once', () => {
    expect(parseDeletionList(JSON.stringify([removed, older, removed]))).toEqual([removed, older]);
  });
});

describe('design file names', () => {
  it('are exactly order-<number>-design-<design ID>.json', () => {
    expect(isDesignFileName(FILE_A)).toBe(true);
    expect(isDesignFileName(`order-1-design-${ID_A}.json`)).toBe(true);
    expect(isDesignFileName(`order-1022-design-${ID_A}.json.pdf`)).toBe(false);
    expect(isDesignFileName(`order-1022-design-${ID_A}_1.json`)).toBe(false);
    expect(isDesignFileName(`order-#1022-design-${ID_A}.json`)).toBe(false);
    expect(isDesignFileName(`order-1022-design-${ID_A.toUpperCase()}.json`)).toBe(false);
    expect(isDesignFileName(`order-1022-label.pdf`)).toBe(false);
    expect(isDesignFileName(`xorder-1022-design-${ID_A}.json`)).toBe(false);
  });

  it("are read from a file's URL: its last part, without the version", () => {
    expect(
      fileNameOfUrl(
        `https://cdn.shopify.com/s/files/1/1011/5226/0416/files/${FILE_A}?v=1797156684`,
      ),
    ).toBe(FILE_A);
    expect(fileNameOfUrl(`https://shop.example/cdn/shop/files/${FILE_B}`)).toBe(FILE_B);
    expect(fileNameOfUrl('not a url')).toBeNull();
  });
});

describe('matchingFileIds (only files with exactly the listed name)', () => {
  it("finds the file whose name is exactly the entry's", () => {
    const files = [
      {
        id: 'gid://shopify/GenericFile/1',
        url: `https://cdn.shopify.com/s/files/1/x/files/${FILE_A}?v=1`,
      },
    ];
    expect(matchingFileIds(FILE_A, files)).toEqual(['gid://shopify/GenericFile/1']);
  });

  it("never takes a file whose name only starts like it (Shopify's search is not exact)", () => {
    const similar = FILE_A.replace('.json', '_9b1c.json');
    const files = [
      {
        id: 'gid://shopify/GenericFile/2',
        url: `https://cdn.shopify.com/s/files/1/x/files/${similar}`,
      },
      {
        id: 'gid://shopify/GenericFile/3',
        url: `https://cdn.shopify.com/s/files/1/x/files/${FILE_B}`,
      },
      { id: 'gid://shopify/GenericFile/4', url: null },
    ];
    expect(matchingFileIds(FILE_A, files)).toEqual([]);
  });
});

describe('remainingEntries (what stays on the list after deleting)', () => {
  it('takes off the files that were dealt with', () => {
    expect(remainingEntries([removed, older], new Set([FILE_A]))).toEqual([older]);
  });

  it('keeps what Flow added in the meantime', () => {
    const added: DeletionEntry = {
      file: `order-1030-design-${ID_B}.json`,
      reason: 'removed',
      date: '2026-12-16',
    };
    expect(remainingEntries([removed, older, added], new Set([FILE_A, FILE_B]))).toEqual([added]);
  });
});

describe('serializeDeletionList', () => {
  it('writes the list as the workflows read it back', () => {
    expect(serializeDeletionList([removed])).toBe(JSON.stringify([removed]));
    expect(parseDeletionList(serializeDeletionList([removed, older]))).toEqual([removed, older]);
    expect(serializeDeletionList([])).toBe('[]');
  });
});

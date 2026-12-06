import type { TFunction } from 'i18next';
import type { UploadIssue } from './types';
import { UPLOAD_WARNING_CODES } from './types';

const WARNING_CODES: ReadonlySet<string> = new Set(UPLOAD_WARNING_CODES);

/** Where the image goes: the label (default) or a collar template's seal. */
export type UploadTarget = 'label' | 'seal';

/** Turns an upload error or warning into its translated message text. */
export function formatIssue(
  t: TFunction,
  issue: UploadIssue,
  fileName: string,
  target: UploadTarget = 'label',
): string {
  const params = { ...issue.params, fileName };
  if (target === 'seal' && issue.code === 'TOO_SMALL') return t('upload:sealTooSmall', params);
  const group = WARNING_CODES.has(issue.code) ? 'warnings' : 'errors';
  return t(`upload:${group}.${issue.code}`, params);
}

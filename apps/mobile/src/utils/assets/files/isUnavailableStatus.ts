import assetFileUnavailableMessages from './assetFileUnavailableMessages';
import type { UnavailableStatus } from './getAssetFileStatusAsync';

/**
 * Whether a file status says the file can't be had: every status assetFileUnavailableMessages has a
 * message for (its keys are exactly UnavailableStatus, by its `satisfies`). Given what
 * getAssetFileStatusAsync found (`{ status }`), it narrows that, so the other branch has a file that
 * can be had.
 */
export default function isUnavailableStatus<F extends { status: string }>(
  found: F,
): found is Extract<F, { status: UnavailableStatus }>;
export default function isUnavailableStatus(status: string | undefined): status is UnavailableStatus;
export default function isUnavailableStatus(statusOrFound: string | { status: string } | undefined): boolean {
  const status = typeof statusOrFound === 'object' ? statusOrFound.status : statusOrFound;
  return status !== undefined && Object.hasOwn(assetFileUnavailableMessages, status);
}

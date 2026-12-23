const OPEN_FINGERPRINT = 'open';

/**
 * Text für Beginn und Ende einer Zeitspanne, als Teil eines Fingerabdrucks (AK-21.4).
 * @param {import('../timeEntries/TimeRange.js').TimeRange} range
 * @returns {string}
 */
export function rangeFingerprint({ start, end }) {
  if (end === null) {
    return `${start.toISOString()}/${OPEN_FINGERPRINT}`;
  }
  return `${start.toISOString()}/${end.toISOString()}`;
}

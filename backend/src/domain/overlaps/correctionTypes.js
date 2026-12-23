import { DeleteCorrection } from './DeleteCorrection.js';
import { MoveStartCorrection } from './MoveStartCorrection.js';
import { Span } from './Span.js';
import { SplitCorrection } from './SplitCorrection.js';
import { TrimEndCorrection } from './TrimEndCorrection.js';

/**
 * Die Fälle A bis D aus L2, Kapitel 5.4. Jede Lage passt zu genau einer Klasse.
 * Ein neuer Fall ist eine neue Klasse in dieser Liste, ohne weitere Verzweigung (Open/Closed).
 */
const CORRECTION_TYPES = Object.freeze([TrimEndCorrection, DeleteCorrection, MoveStartCorrection, SplitCorrection]);

/**
 * Wählt die Korrektur für einen anderen Eintrag, der die bearbeitete Zeit überschneidet.
 * @param {import('../timeEntries/TimeEntry.js').TimeEntry} other
 * @param {Span} edited
 * @param {Date} now aktuelle Zeit, für einen offenen Eintrag (FR-29)
 * @returns {import('./CorrectionAction.js').CorrectionAction}
 */
export function createCorrection(other, edited, now) {
  const otherSpan = Span.of(other.range, now);
  const Type = CORRECTION_TYPES.find((type) => type.matches(otherSpan, edited));
  return new Type(other, edited);
}

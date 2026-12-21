import { TimeRange } from '../timeEntries/TimeRange.js';
import { CorrectionAction } from './CorrectionAction.js';

/**
 * Fall C: Der andere Eintrag beginnt in der bearbeiteten Zeit und endet danach.
 * Sein Beginn wird auf das Ende der bearbeiteten Zeit verschoben.
 * Eine laufende Zeit läuft danach weiter.
 */
export class MoveStartCorrection extends CorrectionAction {
  /**
   * @param {import('./Span.js').Span} other
   * @param {import('./Span.js').Span} edited
   */
  static matches(other, edited) {
    return !other.startsBefore(edited) && other.endsAfter(edited);
  }

  get kind() { return 'moveStart'; }

  describe() {
    const text = this.textFor([this.edited.end]);
    return `${text.range(this.entry.range)} beginnt neu um ${text.time(this.edited.end)}`;
  }

  applyTo(changeSet) {
    const range = new TimeRange(this.edited.end, this.entry.range.end);
    changeSet.update(this.entry.copyWithRange(range));
  }
}

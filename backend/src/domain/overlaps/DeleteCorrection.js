import { CorrectionAction } from './CorrectionAction.js';

/**
 * Fall B: Der andere Eintrag liegt ganz in der bearbeiteten Zeit. Er wird gelöscht.
 * Das gilt auch für eine laufende Zeit, die bis "jetzt" in der bearbeiteten Zeit liegt (AK-20.8).
 */
export class DeleteCorrection extends CorrectionAction {
  /**
   * @param {import('./Span.js').Span} other
   * @param {import('./Span.js').Span} edited
   */
  static matches(other, edited) {
    return !other.startsBefore(edited) && !other.endsAfter(edited);
  }

  get kind() { return 'delete'; }

  describe() {
    return `${this.textFor([]).range(this.entry.range)} wird gelöscht`;
  }

  applyTo(changeSet) {
    changeSet.remove(this.entry);
  }
}

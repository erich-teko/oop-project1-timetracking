import { TimeRange } from '../timeEntries/TimeRange.js';
import { CorrectionAction } from './CorrectionAction.js';

/**
 * Fall A: Der andere Eintrag beginnt vorher und endet in der bearbeiteten Zeit
 * oder gleichzeitig mit ihr (AK-20.11). Sein Ende wird auf den Beginn der bearbeiteten Zeit gekürzt.
 */
export class TrimEndCorrection extends CorrectionAction {
  /**
   * @param {import('./Span.js').Span} other
   * @param {import('./Span.js').Span} edited
   */
  static matches(other, edited) {
    return other.startsBefore(edited) && !other.endsAfter(edited);
  }

  get kind() { return 'trimEnd'; }

  describe() {
    const text = this.textFor([this.edited.start]);
    return `${text.range(this.entry.range)} wird auf ${text.range(this.#newRange())} gekürzt`;
  }

  applyTo(changeSet) {
    changeSet.update(this.entry.copyWithRange(this.#newRange()));
  }

  #newRange() {
    return new TimeRange(this.entry.range.start, this.edited.start);
  }
}

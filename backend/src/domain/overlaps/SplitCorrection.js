import { TimeRange } from '../timeEntries/TimeRange.js';
import { CorrectionAction } from './CorrectionAction.js';

/**
 * Fall D: Der andere Eintrag beginnt echt vorher und endet echt danach.
 * Der erste Teil bleibt der bestehende Eintrag. Der zweite Teil ist ein neuer Eintrag
 * mit demselben Projekt und derselben Beschreibung (L2, Kapitel 5.4).
 * Ein offener Eintrag ist nie Fall D, denn FR-22 lehnt ihn vorher ab.
 */
export class SplitCorrection extends CorrectionAction {
  /**
   * @param {import('./Span.js').Span} other
   * @param {import('./Span.js').Span} edited
   */
  static matches(other, edited) {
    return other.startsBefore(edited) && other.endsAfter(edited);
  }

  get kind() { return 'split'; }

  describe() {
    const text = this.textFor([this.edited.start, this.edited.end]);
    const [first, second] = this.#parts();
    return `${text.range(this.entry.range)} wird aufgeteilt in ${text.range(first)} und ${text.range(second)}`;
  }

  applyTo(changeSet) {
    const [first, second] = this.#parts();
    changeSet.update(this.entry.copyWithRange(first));
    changeSet.add(this.entry.newEntryWithRange(second));
  }

  #parts() {
    const { start, end } = this.entry.range;
    return [new TimeRange(start, this.edited.start), new TimeRange(this.edited.end, end)];
  }
}

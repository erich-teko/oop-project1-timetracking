/** So lange zählt ein offener Eintrag mindestens (FR-29): eine Minute. */
const MIN_DURATION_MS = 60_000;

/**
 * Zeitspanne für die Prüfung auf Überschneidungen.
 * Anders als TimeRange hat sie immer ein Ende: Ein offener Eintrag läuft bis "jetzt" (FR-29).
 * Beginnt er erst in dieser Minute, zählt er als eine Minute lang. So hat jede Spanne eine Dauer.
 * Unveränderlich.
 */
export class Span {
  #startMs;
  #endMs;

  /**
   * @param {Date} start
   * @param {Date} end
   */
  constructor(start, end) {
    this.#startMs = start.getTime();
    this.#endMs = end.getTime();
    Object.freeze(this);
  }

  /**
   * @param {import('../timeEntries/TimeRange.js').TimeRange} range
   * @param {Date} [now] aktuelle Zeit, Pflicht bei einer offenen Zeitspanne
   * @returns {Span}
   */
  static of(range, now) {
    const earliestEndMs = range.start.getTime() + MIN_DURATION_MS;
    return new Span(range.start, new Date(Math.max(range.endAt(now).getTime(), earliestEndMs)));
  }

  get start() { return new Date(this.#startMs); }
  get end() { return new Date(this.#endMs); }

  /**
   * FR-27: Der Beginn des einen liegt vor dem Ende des anderen und umgekehrt.
   * FR-28: Berühren ist keine Überschneidung.
   * @param {Span} other
   */
  overlaps(other) {
    return this.#startMs < other.#endMs && other.#startMs < this.#endMs;
  }

  /** @param {Span} other */
  startsBefore(other) { return this.#startMs < other.#startMs; }

  /** @param {Span} other */
  endsAfter(other) { return this.#endMs > other.#endMs; }
}

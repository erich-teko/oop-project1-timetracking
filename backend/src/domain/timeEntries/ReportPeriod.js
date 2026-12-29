import { ValidationError } from '../errors/ValidationError.js';
import { CalendarDay } from './CalendarDay.js';
import { calendarDayForField } from './localDateTime.js';

const WRONG_ORDER_MESSAGE = 'Bis-Datum muss nach dem Von-Datum liegen';

/**
 * Zeitraum einer Projektauswertung (US-25), zum Beispiel vom 01.11.2026 bis 30.11.2026.
 *
 * Er dauert vom Von-Datum 00:00 bis zum Bis-Datum 24:00 in Europe/Zurich (FR-26). Beide Tage zählen ganz.
 * Von- und Bis-Datum dürfen gleich sein. Dann umfasst der Zeitraum genau diesen Tag (A-25).
 *
 * Wertobjekt: unveränderlich.
 */
export class ReportPeriod {
  #firstDay;
  #lastDay;

  /**
   * @param {{ firstDay: CalendarDay, lastDay: CalendarDay }} values
   * @throws {ValidationError} mit field "to", wenn der letzte Tag vor dem ersten liegt (AK-25.3)
   */
  constructor({ firstDay, lastDay }) {
    if (!(firstDay instanceof CalendarDay) || !(lastDay instanceof CalendarDay)) {
      throw new TypeError('firstDay und lastDay müssen CalendarDay sein.');
    }
    if (lastDay.startsAt() < firstDay.startsAt()) {
      throw new ValidationError(WRONG_ORDER_MESSAGE, { field: 'to' });
    }

    this.#firstDay = firstDay;
    this.#lastDay = lastDay;
    Object.freeze(this);
  }

  /**
   * Zeitraum aus den Eingaben des Benutzers.
   * @param {string} from Von-Datum im Format JJJJ-MM-TT
   * @param {string} to Bis-Datum im Format JJJJ-MM-TT
   * @returns {ReportPeriod}
   * @throws {ValidationError} mit field "from" oder "to", wenn ein Datum fehlt, es nicht gibt
   *   oder das Bis-Datum vor dem Von-Datum liegt (NFR-02, AK-25.3)
   */
  static fromIsoDates(from, to) {
    return new ReportPeriod({
      firstDay: calendarDayForField(from, 'from'),
      lastDay: calendarDayForField(to, 'to'),
    });
  }

  /** @returns {CalendarDay} Tag des Von-Datums */
  get firstDay() {
    return this.#firstDay;
  }

  /** @returns {CalendarDay} Tag des Bis-Datums */
  get lastDay() {
    return this.#lastDay;
  }

  /** @returns {Date} Beginn des Zeitraums, 00:00 Ortszeit am Von-Datum */
  startsAt() {
    return this.#firstDay.startsAt();
  }

  /** @returns {Date} Ende des Zeitraums, 24:00 Ortszeit am Bis-Datum (AK-25.4) */
  endsAt() {
    return this.#lastDay.endsAt();
  }

  /**
   * @param {Date} instant
   * @returns {boolean} true, wenn der Zeitpunkt ab dem Beginn und vor dem Ende des Zeitraums liegt
   */
  contains(instant) {
    return instant >= this.startsAt() && instant < this.endsAt();
  }
}

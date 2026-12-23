import { CalendarDay } from './CalendarDay.js';

const DAYS_PER_WEEK = 7;

/**
 * Eine Kalenderwoche von Montag 00:00 bis Sonntag 24:00 in Europe/Zurich (FR-26).
 *
 * Sie besteht aus sieben Kalendertagen. Darum stimmt ihre Länge auch in einer Woche mit Zeitumstellung (AK-24.4).
 *
 * Wertobjekt: unveränderlich.
 */
export class CalendarWeek {
  #days;

  /**
   * @param {CalendarDay} day ein beliebiger Tag der Woche
   */
  constructor(day) {
    if (!(day instanceof CalendarDay)) {
      throw new TypeError('day muss ein CalendarDay sein.');
    }
    this.#days = Object.freeze(weekDaysFrom(mondayOf(day)));
    Object.freeze(this);
  }

  /** @returns {readonly CalendarDay[]} die sieben Tage von Montag bis Sonntag (AK-24.1) */
  get days() {
    return this.#days;
  }

  /** @returns {CalendarDay} */
  get monday() {
    return this.#days[0];
  }

  /** @returns {CalendarDay} */
  get sunday() {
    return this.#days[DAYS_PER_WEEK - 1];
  }

  /** @returns {Date} Beginn der Woche, Montag 00:00 Ortszeit */
  startsAt() {
    return this.monday.startsAt();
  }

  /** @returns {Date} Ende der Woche, Sonntag 24:00 Ortszeit. Das ist der Beginn der nächsten Woche. */
  endsAt() {
    return this.sunday.endsAt();
  }

  /** @returns {CalendarWeek} die Woche davor (A-23) */
  previous() {
    return new CalendarWeek(this.monday.previous());
  }

  /** @returns {CalendarWeek} die Woche danach (A-23) */
  next() {
    return new CalendarWeek(this.sunday.next());
  }
}

function mondayOf(day) {
  let monday = day;
  for (let remaining = daysSinceMonday(day); remaining > 0; remaining -= 1) {
    monday = monday.previous();
  }
  return monday;
}

/**
 * Tage seit dem letzten Montag: Montag 0, Sonntag 6.
 * Der Wochentag hängt nur vom Datum ab. Darum genügt hier das Datum in UTC.
 * getUTCDay() zählt ab Sonntag. Die Verschiebung um 6 Tage macht den Montag zur 0.
 */
function daysSinceMonday(day) {
  const weekdayFromSunday = new Date(`${day.isoDate}T00:00:00Z`).getUTCDay();
  return (weekdayFromSunday + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;
}

function weekDaysFrom(monday) {
  const days = [monday];
  while (days.length < DAYS_PER_WEEK) {
    days.push(days.at(-1).next());
  }
  return days;
}

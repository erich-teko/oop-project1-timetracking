/**
 * Übersetzt zwischen den Tagen der API ("2026-11-23") und den Date-Objekten des Kalenders.
 *
 * Der Kalender versteht ein Date als Tag in der Zeitzone des Browsers. Darum rechnen beide Richtungen
 * mit lokalen Werten. Der Tag bleibt so in jeder Zeitzone gleich (FR-26, ADR-05).
 */

const WEEKDAY_FORMAT = new Intl.DateTimeFormat("de-CH", { weekday: "short" });

/**
 * @param {string} isoDate Tag im Format JJJJ-MM-TT
 * @returns {Date} 00:00 dieses Tages in der Zeitzone des Browsers
 */
export function dateFromIso(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/**
 * @param {Date} date vom Kalender gewählter Tag
 * @returns {string} Tag im Format JJJJ-MM-TT
 */
export function isoFromDate(date) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Kurzer Wochentag, zum Beispiel "Mo" für den 23.11.2026.
 * @param {string} isoDate Tag im Format JJJJ-MM-TT
 * @returns {string}
 */
export function weekdayOf(isoDate) {
  return WEEKDAY_FORMAT.format(dateFromIso(isoDate));
}

/**
 * Zeitraum für den Kalender.
 * @param {{ from: string, to: string }} period Tage im Format JJJJ-MM-TT, ohne Auswahl leer
 * @returns {{ from: Date, to: Date } | undefined} undefined ohne Auswahl
 */
export function rangeFromPeriod({ from, to }) {
  if (from === "") {
    return undefined;
  }
  return { from: dateFromIso(from), to: dateFromIso(to) };
}

/**
 * Zeitraum aus der Auswahl im Kalender.
 * @param {{ from: Date, to: Date | undefined }} range
 * @returns {{ from: string, to: string } | null} Tage im Format JJJJ-MM-TT, null solange das Ende fehlt
 */
export function periodFromRange({ from, to }) {
  if (to === undefined) {
    return null;
  }
  return { from: isoFromDate(from), to: isoFromDate(to) };
}

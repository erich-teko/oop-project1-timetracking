/**
 * Anzeige von Datum, Uhrzeit und Dauer nach NFR-08.
 *
 * Reine Formatierung ohne Fachregeln: Die API liefert lokale Werte in Europe/Zurich,
 * zum Beispiel "2026-11-23" und "08:00", und Dauern in Minuten (FR-26, NFR-12).
 */

const MINUTES_PER_HOUR = 60;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Text für das Ende einer laufenden Zeit (AK-23.4). */
export const RUNNING_LABEL = "läuft";

/**
 * Dauer in Stunden und Minuten, zum Beispiel 225 Minuten als "3:45" (AK-23.2, NFR-08).
 * Über 24 Stunden zählen die Stunden weiter, zum Beispiel "26:00".
 * @param {number} minutes ganze Minuten ab 0
 * @returns {string}
 */
export function formatDuration(minutes) {
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const rest = minutes % MINUTES_PER_HOUR;
  return `${hours}:${String(rest).padStart(2, "0")}`;
}

/**
 * Datum im Format TT.MM.JJJJ, zum Beispiel "2026-11-23" als "23.11.2026" (NFR-08).
 * Einen unerwarteten Wert gibt sie unverändert zurück, damit nichts verloren geht.
 * @param {string} isoDate Datum im Format JJJJ-MM-TT
 * @returns {string}
 */
export function formatDate(isoDate) {
  const match = ISO_DATE_PATTERN.exec(isoDate);
  if (match === null) {
    return isoDate;
  }
  const [, year, month, day] = match;
  return `${day}.${month}.${year}`;
}

/**
 * Ende eines Eintrags in der Tagesliste.
 * - Laufende Zeit: "läuft" (AK-23.4)
 * - Ende am selben Tag: nur die Uhrzeit, zum Beispiel "09:30"
 * - Ende an einem anderen Tag: Uhrzeit mit Datum dahinter, zum Beispiel "02:00 (24.11.2026)" (AK-23.3).
 *   Die Uhrzeit steht vorne, damit in der Spalte alle Uhrzeiten untereinander stehen.
 *
 * @param {{ isRunning: boolean, endDate: string | null, endTime: string | null }} entry
 * @param {string} listDate angezeigter Tag im Format JJJJ-MM-TT
 * @returns {string}
 */
export function formatEntryEnd(entry, listDate) {
  if (entry.isRunning) {
    return RUNNING_LABEL;
  }
  if (entry.endDate === listDate) {
    return entry.endTime;
  }
  return `${entry.endTime} (${formatDate(entry.endDate)})`;
}

/**
 * Text des Hinweises auf eine offene Zeit, zum Beispiel "Offene Zeit seit 22.11.2026 17:00" (AK-19.1).
 * @param {{ date: string, startTime: string }} reminder
 * @returns {string}
 */
export function openReminderText(reminder) {
  return `Offene Zeit seit ${formatDate(reminder.date)} ${reminder.startTime}`;
}

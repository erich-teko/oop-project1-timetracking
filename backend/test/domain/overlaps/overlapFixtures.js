import { TimeEntry } from '../../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../../src/domain/timeEntries/TimeRange.js';

/**
 * Beispieldaten aus L2, US-20: Alle Zeiten liegen am 23.11.2026 in Europe/Zurich (UTC+1).
 * Ein Wert wie "24.11. 02:00" liegt am Tag danach. Das ist nur die Schreibweise der Testdaten.
 */
export function at(value) {
  let [day, time] = ['23.11.', value];
  if (value.includes(' ')) [day, time] = value.split(' ');
  const [dd, mm] = day.split('.');
  return new Date(`2026-${mm}-${dd}T${time}:00+01:00`);
}

export function range(from, to = null) {
  if (to === null) return new TimeRange(at(from));
  return new TimeRange(at(from), at(to));
}

let nextId = 100;

/**
 * @param {string} from zum Beispiel "08:00"
 * @param {string | null} [to] null für einen offenen Eintrag
 * @param {{ id?: number | null, userId?: number, projectId?: number, description?: string }} [fields]
 */
export function entry(from, to = null, fields = {}) {
  return new TimeEntry({
    id: nextId++, userId: 1, projectId: 1, description: 'Umsetzung', ...fields, range: range(from, to),
  });
}

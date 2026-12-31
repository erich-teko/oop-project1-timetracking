import useSWR from "swr";
import { getWeekReport } from "@/api/reportApi";
import { useSession } from "@/hooks/useSession";

const WEEK_REPORT_PATH = "/reports/week";

/**
 * SWR-Schlüssel der Wochenauswertung, eigener Schlüssel je Benutzer und Woche (FR-01).
 * Ohne Datum steht null für die aktuelle Woche. Welche das ist, bestimmt das Backend (FR-26).
 * Ohne angemeldeten Benutzer gibt es keinen Schlüssel. Dann lädt SWR nichts.
 *
 * @param {{ id: number } | null} user angemeldeter Benutzer
 * @param {string} [date] Tag der Woche im Format JJJJ-MM-TT
 * @returns {[string, number, string | null] | null}
 */
export function weekReportKey(user, date) {
  if (!user) {
    return null;
  }
  if (date === undefined) {
    return [WEEK_REPORT_PATH, user.id, null];
  }
  return [WEEK_REPORT_PATH, user.id, date];
}

/**
 * Prüft, ob ein SWR-Schlüssel zu einer Wochenauswertung des Benutzers gehört, egal zu welcher Woche.
 * @param {{ id: number } | null} user angemeldeter Benutzer
 * @returns {(key: unknown) => boolean}
 */
export function isWeekReportKeyOf(user) {
  return (key) => Array.isArray(key) && user !== null && key[0] === WEEK_REPORT_PATH && key[1] === user.id;
}

/**
 * Wochenauswertung des angemeldeten Benutzers (US-24).
 *
 * Beim Blättern zeigt SWR die bisherige Woche weiter, bis die neue geladen ist. So springt die Seite nicht.
 * Beim Öffnen der Seite lädt SWR neu. Darum sind Änderungen an den Zeiten sofort enthalten.
 *
 * @param {string} [date] Tag der Woche im Format JJJJ-MM-TT, ohne Angabe die aktuelle Woche
 * @returns {{
 *   weekReport: import("@/api/reportApi").WeekReport | undefined,
 *   isLoading: boolean,
 *   error: Error | undefined,
 *   reload: () => Promise<unknown>,
 * }} weekReport ist undefined, solange nichts geladen ist
 */
export function useWeekReport(date) {
  const { user } = useSession();
  const { data, error, isLoading, mutate } = useSWR(
    weekReportKey(user, date),
    () => getWeekReport(date),
    { keepPreviousData: true },
  );

  function reload() {
    return mutate();
  }

  return { weekReport: data, isLoading, error, reload };
}

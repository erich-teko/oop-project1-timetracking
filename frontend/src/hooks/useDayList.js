import useSWR, { useSWRConfig } from "swr";
import { getDayList } from "@/api/timeEntryApi";
import { useSession } from "@/hooks/useSession";

const DAY_LIST_PATH = "/time-entries/day";

/**
 * SWR-Schlüssel der Tagesliste, eigener Schlüssel je Benutzer und Tag (FR-01).
 * Ohne Datum steht null für "heute". Welcher Tag das ist, bestimmt das Backend (FR-26).
 * Ohne angemeldeten Benutzer gibt es keinen Schlüssel. Dann lädt SWR nichts.
 *
 * @param {{ id: number } | null} user angemeldeter Benutzer
 * @param {string} [date] Tag im Format JJJJ-MM-TT
 * @returns {[string, number, string | null] | null}
 */
export function dayListKey(user, date) {
  if (!user) {
    return null;
  }
  if (date === undefined) {
    return [DAY_LIST_PATH, user.id, null];
  }
  return [DAY_LIST_PATH, user.id, date];
}

/**
 * Prüft, ob ein SWR-Schlüssel zu einer Tagesliste des Benutzers gehört, egal zu welchem Tag.
 * @param {{ id: number } | null} user angemeldeter Benutzer
 * @returns {(key: unknown) => boolean}
 */
export function isDayListKeyOf(user) {
  return (key) => Array.isArray(key) && key[0] === DAY_LIST_PATH && key[1] === user?.id;
}

/**
 * Tagesliste des angemeldeten Benutzers (US-23).
 *
 * Beim Blättern (AK-23.5) zeigt SWR die bisherige Liste weiter, bis der neue Tag geladen ist.
 * So springt die Seite nicht. Nach einer Änderung an einer Zeit lädt reload() die Liste neu.
 * Das gilt für alle Tage: Ein Eintrag kann den Tag wechseln, und eine Korrektur kann den Nachbartag treffen.
 *
 * @param {string} [date] Tag im Format JJJJ-MM-TT, ohne Angabe heute
 * @returns {{
 *   dayList: import("@/api/timeEntryApi").DayList | undefined,
 *   isLoading: boolean,
 *   error: Error | undefined,
 *   reload: () => Promise<unknown>,
 * }} dayList ist undefined, solange nichts geladen ist
 */
export function useDayList(date) {
  const { user } = useSession();
  const { mutate } = useSWRConfig();
  const { data, error, isLoading } = useSWR(
    dayListKey(user, date),
    () => getDayList(date),
    { keepPreviousData: true },
  );

  function reload() {
    return mutate(isDayListKeyOf(user));
  }

  return { dayList: data, isLoading, error, reload };
}

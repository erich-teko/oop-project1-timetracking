import useSWR from "swr";
import { getRunningEntry } from "@/api/stopwatchApi";
import { useSession } from "@/hooks/useSession";

const RUNNING_ENTRY_PATH = "/time-entries/running";

/**
 * SWR-Schlüssel der laufenden Zeit, eigener Schlüssel je Benutzer (FR-01).
 * Ohne angemeldeten Benutzer gibt es keinen Schlüssel. Dann lädt SWR nichts.
 *
 * @param {{ id: number } | null} user angemeldeter Benutzer
 * @returns {[string, number] | null}
 */
export function runningEntryKey(user) {
  if (!user) {
    return null;
  }
  return [RUNNING_ENTRY_PATH, user.id];
}

/**
 * Laufende Zeit des angemeldeten Benutzers für die Stoppuhr (US-14, US-15).
 *
 * SWR lädt neu, wenn das Fenster wieder in den Vordergrund kommt, zum Beispiel nach dem Stoppen in einem anderen Tab.
 * Nach jeder Änderung an einer Zeit lädt reload() den Stand sofort neu.
 *
 * @returns {{
 *   running: import("@/api/stopwatchApi").RunningEntry | null | undefined,
 *   error: Error | undefined,
 *   reload: () => Promise<unknown>,
 * }} running ist null, wenn keine Zeit läuft (AK-15.3), und undefined, solange nichts geladen ist
 */
export function useRunningEntry() {
  const { user } = useSession();
  const { data, error, mutate } = useSWR(runningEntryKey(user), () => getRunningEntry());

  function reload() {
    return mutate();
  }

  return { running: data, error, reload };
}

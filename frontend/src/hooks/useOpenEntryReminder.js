import useSWR from "swr";
import { getOpenReminder } from "@/api/timeEntryApi";
import { useSession } from "@/hooks/useSession";

const OPEN_REMINDER_PATH = "/time-entries/open-reminder";

/**
 * SWR-Schlüssel des Hinweises auf eine offene Zeit, eigener Schlüssel je Benutzer (FR-01).
 * Ohne angemeldeten Benutzer gibt es keinen Schlüssel. Dann lädt SWR nichts.
 *
 * @param {{ id: number } | null} user angemeldeter Benutzer
 * @returns {[string, number] | null}
 */
export function openReminderKey(user) {
  if (!user) {
    return null;
  }
  return [OPEN_REMINDER_PATH, user.id];
}

/**
 * Hinweis auf eine offene Zeit von einem früheren Tag (US-19, FR-21).
 *
 * Ist die Zeit abgeschlossen, liefert das Backend keinen Hinweis mehr (AK-19.3).
 * SWR lädt neu, wenn das Fenster wieder in den Vordergrund kommt.
 * Stoppen (US-15) und Bearbeiten (US-17) rufen danach reload() auf, damit der Hinweis sofort verschwindet.
 *
 * @returns {{
 *   reminder: import("@/api/timeEntryApi").OpenReminder | null,
 *   error: Error | undefined,
 *   reload: () => Promise<unknown>,
 * }} reminder ist null, solange nichts geladen ist oder kein Hinweis nötig ist
 */
export function useOpenEntryReminder() {
  const { user } = useSession();
  const { data, error, mutate } = useSWR(openReminderKey(user), () => getOpenReminder());

  let reminder = null;
  if (data) {
    reminder = data;
  }

  function reload() {
    return mutate();
  }

  return { reminder, error, reload };
}

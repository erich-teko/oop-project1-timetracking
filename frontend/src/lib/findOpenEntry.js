import { GENERAL_ERROR, formErrorsFrom } from "./formErrors.js";

/**
 * Sucht den Eintrag zum Hinweis "Offene Zeit seit ...", damit er sich bearbeiten lässt (AK-19.2).
 *
 * Er steht in der Tagesliste seines Beginns (AK-23.3). Sie wird frisch geladen, damit das Formular
 * den aktuellen Stand zeigt. Ist die Zeit inzwischen gelöscht oder beendet, ist entry undefined.
 *
 * @param {{
 *   reminder: import("@/api/timeEntryApi.js").OpenReminder,
 *   loadDayList: (isoDate: string) => Promise<import("@/api/timeEntryApi.js").DayList>,
 * }} request
 * @returns {Promise<{ entry: import("@/api/timeEntryApi.js").DayListEntry | undefined, error: string | null }>}
 */
export async function findOpenEntry({ reminder, loadDayList }) {
  try {
    const { entries } = await loadDayList(reminder.date);
    return { entry: entries.find(({ id, isRunning }) => id === reminder.id && isRunning), error: null };
  } catch (error) {
    return { entry: undefined, error: formErrorsFrom(error, [])[GENERAL_ERROR] };
  }
}

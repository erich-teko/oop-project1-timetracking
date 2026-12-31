import { useState } from "react";
import { useSWRConfig } from "swr";
import { startTimeEntry, stopTimeEntry } from "@/api/stopwatchApi";
import { useDayList } from "@/hooks/useDayList";
import { useOpenEntryReminder } from "@/hooks/useOpenEntryReminder";
import { useProjects } from "@/hooks/useProjects";
import { useRunningEntry } from "@/hooks/useRunningEntry";
import { useSession } from "@/hooks/useSession";
import { isWeekReportKeyOf } from "@/hooks/useWeekReport";
import { GENERAL_ERROR, formErrorsFrom } from "@/lib/formErrors";
import { runAndReload } from "@/lib/runAndReload";
import { projectOptions } from "@/lib/timeEntryFormRules";

/**
 * Daten und Aktionen der Stoppuhr (US-14, US-15).
 *
 * Nach dem Starten und Stoppen lädt sie die laufende Zeit, die Tageslisten (AK-23.4),
 * den Hinweis auf eine offene Zeit (AK-19.3), die Projekte mit ihrem Budget (US-13)
 * und eine angezeigte Wochenauswertung (US-24) neu.
 *
 * @returns {{
 *   running: import("@/api/stopwatchApi").RunningEntry | null | undefined,
 *   projects: Array<{ value: number, label: string }> | undefined,
 *   loadError: string | null,
 *   isBusy: boolean,
 *   stoppedEntry: import("@/api/stopwatchApi").StoppedEntry | null,
 *   start: (values: { projectId: number, description: string }) => Promise<{ message: string }>,
 *   stop: () => Promise<{ message: string }>,
 * }} running und projects sind undefined, solange nichts geladen ist. loadError nennt den Grund, wenn das Laden scheitert (NFR-03).
 * stoppedEntry ist die zuletzt gestoppte Zeit. Sie steht fest, bevor etwas neu lädt.
 * isBusy ist true vom Klick auf Starten oder Stoppen bis alles neu geladen ist.
 */
export function useStopwatch() {
  const { user } = useSession();
  const { mutate } = useSWRConfig();
  const { running, error: runningError, reload: reloadRunning } = useRunningEntry();
  const { reload: reloadDayList } = useDayList();
  const [isBusy, setIsBusy] = useState(false);
  const [stoppedEntry, setStoppedEntry] = useState(null);
  const { reload: reloadReminder } = useOpenEntryReminder();
  const { projects, customers, isLoading, error: projectsError, reload: reloadProjects } = useProjects();

  // Scheitert nur das Neuladen im Hintergrund, bleiben die geladenen Projekte wählbar.
  let options;
  if (!isLoading && (!projectsError || projects.length > 0)) {
    options = projectOptions(projects, customers);
  }

  let loadError = null;
  if (options === undefined && projectsError) {
    loadError = formErrorsFrom(projectsError, [])[GENERAL_ERROR];
  } else if (running === undefined && runningError) {
    loadError = formErrorsFrom(runningError, [])[GENERAL_ERROR];
  }

  function reloadAll() {
    return Promise.all([
      reloadRunning(),
      reloadDayList(),
      reloadReminder(),
      reloadProjects(),
      mutate(isWeekReportKeyOf(user)),
    ]);
  }

  async function send(request) {
    const result = await request();
    if (result.stoppedEntry !== null) {
      setStoppedEntry(result.stoppedEntry);
    }
    return result;
  }

  async function change(request) {
    setIsBusy(true);
    try {
      return await runAndReload(() => send(request), reloadAll);
    } finally {
      setIsBusy(false);
    }
  }

  return {
    running,
    projects: options,
    loadError,
    isBusy,
    stoppedEntry,
    start: (values) => change(() => startTimeEntry(values)),
    stop: () => change(stopTimeEntry),
  };
}

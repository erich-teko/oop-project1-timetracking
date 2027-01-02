import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import ApiStatus from "@/components/ApiStatus";
import ErrorBanner from "@/components/ErrorBanner";
import OpenEntryReminder from "@/components/OpenEntryReminder";
import Stopwatch from "@/components/Stopwatch";
import ThemeToggle from "@/components/ThemeToggle";
import { getDayList } from "@/api/timeEntryApi";
import { useOpenEntryReminder } from "@/hooks/useOpenEntryReminder";
import { useStopwatch } from "@/hooks/useStopwatch";
import { findOpenEntry } from "@/lib/findOpenEntry";
import { GENERAL_ERROR, formErrorsFrom } from "@/lib/formErrors";
import CustomersPage from "@/pages/CustomersPage";
import ProjectsPage from "@/pages/ProjectsPage";
import TimesPage from "@/pages/TimesPage";
import WeekReportPage from "@/pages/WeekReportPage";
import ProjectReportPage from "@/pages/ProjectReportPage";

const TIMES_PAGE_ID = "zeiten";

// Zentrale Konfiguration unserer Seiten
const pages = [
  { id: "kunden", label: "Kunden", component: CustomersPage },
  { id: "projekte", label: "Projekte", component: ProjectsPage },
  { id: TIMES_PAGE_ID, label: "Zeiten", component: TimesPage },
  { id: "wochenauswertung", label: "Wochenauswertung", component: WeekReportPage },
  { id: "projektauswertung", label: "Projektauswertung", component: ProjectReportPage },
];

/**
 * Startseite für angemeldete Personen mit Navigation und Abmelden (US-03).
 * @param {{ onLogout: () => Promise<void> }} props
 */
function MainLayout({ onLogout }) {
  const [activePageId, setActivePageId] = useState("kunden");
  const [logoutError, setLogoutError] = useState(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  // Ein Fehler beim Laden des Hinweises blendet ihn nur aus. Die Seite bleibt nutzbar.
  const { reminder, reload: reloadReminder } = useOpenEntryReminder();
  const stopwatch = useStopwatch();
  const [reminderError, setReminderError] = useState(null);
  // Eintrag, mit dem die Seite "Zeiten" beginnt (AK-19.2). Jeder Klick auf den Hinweis zählt openCount hoch.
  // Als key der Seite öffnet das den Eintrag auch, wenn "Zeiten" schon angezeigt wird.
  const [timesStart, setTimesStart] = useState({ openCount: 0, initialForm: undefined });

  const activePage = pages.find((page) => page.id === activePageId);
  const ActiveComponent = activePage.component;

  function variantFor(pageId) {
    if (pageId === activePageId) {
      return "default";
    }
    return "outline";
  }

  function showPage(pageId) {
    setReminderError(null);
    setTimesStart((current) => ({ ...current, initialForm: undefined }));
    setActivePageId(pageId);
  }

  async function handleEditOpenEntry() {
    setReminderError(null);
    const { entry, error } = await findOpenEntry({ reminder, loadDayList: getDayList });
    if (error !== null) {
      setReminderError(error);
      return;
    }
    if (entry === undefined) {
      // Die Zeit ist inzwischen beendet oder gelöscht. Der Hinweis verschwindet (AK-19.3).
      await reloadReminder();
      return;
    }
    setTimesStart(({ openCount }) => ({ openCount: openCount + 1, initialForm: { entry, date: reminder.date } }));
    setActivePageId(TIMES_PAGE_ID);
  }

  async function handleLogout() {
    setLogoutError(null);
    setIsLoggingOut(true);
    try {
      await onLogout();
    } catch (error) {
      setLogoutError(formErrorsFrom(error, [])[GENERAL_ERROR]);
      setIsLoggingOut(false);
    }
  }

  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Freelancer Zeiterfassung</h1>
        <div className="flex items-center gap-2">
          <ApiStatus />
          <ThemeToggle />
          <Button variant="outline" disabled={isLoggingOut} onClick={handleLogout}>
            <LogOut aria-hidden="true" data-icon="inline-start" />
            Abmelden
          </Button>
        </div>
      </div>

      <ErrorBanner message={logoutError} onClose={() => setLogoutError(null)} />

      {/* US-19: auf jeder Seite sichtbar. */}
      <ErrorBanner message={reminderError} onClose={() => setReminderError(null)} />
      <OpenEntryReminder reminder={reminder} onEdit={handleEditOpenEntry} />

      {/* US-14, US-15: auf jeder Seite sichtbar, damit es ab der Startseite wenige Klicks braucht (NFR-07). */}
      <Stopwatch
        running={stopwatch.running}
        projects={stopwatch.projects}
        loadError={stopwatch.loadError}
        onStart={stopwatch.start}
        onStop={stopwatch.stop}
      />

      <nav className="mb-8 flex flex-wrap gap-3">
        {pages.map((page) => (
          <Button
            key={page.id}
            variant={variantFor(page.id)}
            onClick={() => showPage(page.id)}
          >
            {page.label}
          </Button>
        ))}
      </nav>

      <ActiveComponent
        key={timesStart.openCount}
        initialForm={timesStart.initialForm}
        isStopwatchBusy={stopwatch.isBusy}
        stoppedEntry={stopwatch.stoppedEntry}
      />
    </>
  );
}

export default MainLayout;

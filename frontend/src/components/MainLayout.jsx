import { useState } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import ApiStatus from "@/components/ApiStatus";
import ErrorBanner from "@/components/ErrorBanner";
import OpenEntryReminder from "@/components/OpenEntryReminder";
import ThemeToggle from "@/components/ThemeToggle";
import { useOpenEntryReminder } from "@/hooks/useOpenEntryReminder";
import { GENERAL_ERROR, formErrorsFrom } from "@/lib/formErrors";
import CustomersPage from "@/pages/CustomersPage";
import ProjectsPage from "@/pages/ProjectsPage";
import TimesPage from "@/pages/TimesPage";
import ReportsPage from "@/pages/ReportsPage";

// Zentrale Konfiguration unserer Seiten
const pages = [
  { id: "kunden", label: "Kunden", component: CustomersPage },
  { id: "projekte", label: "Projekte", component: ProjectsPage },
  { id: "zeiten", label: "Zeiten", component: TimesPage },
  { id: "auswertungen", label: "Auswertungen", component: ReportsPage },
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
  const { reminder } = useOpenEntryReminder();

  const activePage = pages.find((page) => page.id === activePageId);
  const ActiveComponent = activePage.component;

  function variantFor(pageId) {
    if (pageId === activePageId) {
      return "default";
    }
    return "outline";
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

      {/* US-19: auf jeder Seite sichtbar. onEdit für AK-19.2 folgt mit US-17. */}
      <OpenEntryReminder reminder={reminder} />

      <nav className="mb-8 flex flex-wrap gap-3">
        {pages.map((page) => (
          <Button
            key={page.id}
            variant={variantFor(page.id)}
            onClick={() => setActivePageId(page.id)}
          >
            {page.label}
          </Button>
        ))}
      </nav>

      <ActiveComponent />
    </>
  );
}

export default MainLayout;

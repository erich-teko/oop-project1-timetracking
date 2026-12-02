import { useState } from "react";
import { Button } from "@/components/ui/button";
import CustomersPage from "./pages/CustomersPage";
import ProjectsPage from "./pages/ProjectsPage";
import TimesPage from "./pages/TimesPage";
import ReportsPage from "./pages/ReportsPage";
import ApiConnectionTest from "./components/ApiConnectionTest";

// Zentrale Konfiguration unserer Seiten
const pages = [
  { id: "kunden", label: "Kunden", component: CustomersPage },
  { id: "projekte", label: "Projekte", component: ProjectsPage },
  { id: "zeiten", label: "Zeiten", component: TimesPage },
  { id: "auswertungen", label: "Auswertungen", component: ReportsPage },
];

function App() {
  const [activePageId, setActivePageId] = useState("kunden");

  const activePage = pages.find((page) => page.id === activePageId);

  const ActiveComponent = activePage.component;

  return (
    <main className="min-h-screen bg-background p-8">
      <h1 className="mb-6 text-3xl font-bold">Freelancer Zeiterfassung</h1>

      <ApiConnectionTest />

      <nav className="mb-8 flex flex-wrap gap-3">
        {pages.map((page) => (
          <Button
            key={page.id}
            variant={activePageId === page.id ? "default" : "outline"}
            onClick={() => setActivePageId(page.id)}
          >
            {page.label}
          </Button>
        ))}
      </nav>

      <ActiveComponent />
    </main>
  );
}

export default App;

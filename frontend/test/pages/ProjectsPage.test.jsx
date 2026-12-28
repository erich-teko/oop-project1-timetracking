import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ProjectsPage, { ProjectsContent } from "../../src/pages/ProjectsPage.jsx";
import { ApiError } from "../../src/api/ApiError.js";

function noop() {}

const CUSTOMERS = Object.freeze([
  { id: 1, displayName: "Muster AG" },
]);

const PROJECTS = Object.freeze([
  {
    id: 5,
    customerId: 1,
    name: "Website",
    description: "Neue Website",
    targetHours: 40,
    status: "ACTIVE",
    actualMinutes: 1800,
    budgetPercent: 75,
    isOverBudget: false,
  },
  {
    id: 6,
    customerId: 1,
    name: "Archiv",
    description: "",
    targetHours: 12,
    status: "CLOSED",
    actualMinutes: 0,
    budgetPercent: 0,
    isOverBudget: false,
  },
]);

function renderContent(props) {
  return renderToStaticMarkup(
    <ProjectsContent
      form={null}
      projects={PROJECTS}
      customers={CUSTOMERS}
      isLoading={false}
      loadError={undefined}
      isClosing={false}
      onEdit={noop}
      onClose={noop}
      onSaved={noop}
      onCancel={noop}
      onReload={noop}
      onSubmit={noop}
      {...props}
    />,
  );
}

describe("ProjectsPage", () => {
  it("US-10: zeigt Titel und Knopf zum Erfassen", () => {
    const html = renderToStaticMarkup(<ProjectsPage />);

    expect(html).toContain("Projekte</h2>");
    expect(html).toContain("Projekt erfassen");
  });
});

describe("ProjectsContent", () => {
  it("AK-10.1 / AK-11.1: zeigt Projekt, Kundennamen, Zielstunden und Beschreibung", () => {
    const html = renderContent();

    expect(html).toContain("Website");
    expect(html).toContain("Muster AG");
    expect(html).toContain("40");
    expect(html).toContain("Neue Website");
  });

  it("US-10: zeigt das Formular statt der Liste", () => {
    const html = renderContent({ form: { project: undefined } });

    expect(html).toContain("Projekt erfassen</h3>");
    expect(html).not.toContain("Website");
  });

  it("zeigt während des Ladens einen Hinweis statt der Liste", () => {
    const html = renderContent({ isLoading: true, projects: [] });

    expect(html).toContain("Projekte werden geladen ...");
    expect(html).not.toContain("Noch keine Projekte erfasst");
  });

  it("NFR-03: zeigt einen Ladefehler mit erneut laden", () => {
    const loadError = new ApiError("Die API ist nicht erreichbar.");
    const html = renderContent({ loadError, projects: [] });

    expect(html).toContain('role="alert"');
    expect(html).toContain("Die API ist nicht erreichbar.");
    expect(html).toContain("Erneut laden");
  });

  it("AK-11.2 / AK-12.4: abgeschlossene Projekte haben keine Aktionsknöpfe", () => {
    const html = renderContent({ projects: [PROJECTS[1]] });

    expect(html).toContain("Abgeschlossen");
    expect(html).not.toContain('aria-label="Archiv bearbeiten"');
    expect(html).not.toContain('aria-label="Archiv abschliessen"');
  });

  it("AK-11.3: zeigt den Kunden unveränderbar im Bearbeitungsformular", () => {
    const html = renderContent({ form: { project: PROJECTS[0] } });

    expect(html).toContain("Muster AG");
    expect(html).not.toContain('id="project-customer"');
  });
});

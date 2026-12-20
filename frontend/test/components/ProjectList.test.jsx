import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import CloseProjectDialog from "../../src/components/CloseProjectDialog.jsx";
import ProjectList from "../../src/components/ProjectList.jsx";

function noop() {}

const ACTIVE_PROJECT = {
  id: 5,
  customerId: 1,
  name: "Website",
  description: "Neue Website\nmit Formular",
  targetHours: 40,
  status: "ACTIVE",
};

const CLOSED_PROJECT = {
  id: 6,
  customerId: 1,
  name: "Archiv",
  description: "",
  targetHours: 12,
  status: "CLOSED",
};

const CUSTOMERS = [{ id: 1, displayName: "Muster AG" }];

describe("ProjectList", () => {
  it("zeigt eine Meldung ohne Projekte", () => {
    const html = renderToStaticMarkup(
      <ProjectList projects={[]} customers={CUSTOMERS} onEdit={noop} onClose={noop} />,
    );

    expect(html).toContain("Noch keine Projekte erfasst");
    expect(html).not.toContain("<table");
  });

  it("AK-11.4: erhält Zeilenumbrüche der Auftragsbeschreibung", () => {
    const html = renderToStaticMarkup(
      <ProjectList projects={[ACTIVE_PROJECT]} customers={CUSTOMERS} onEdit={noop} onClose={noop} />,
    );

    expect(html).toContain("whitespace-pre-wrap");
    expect(html).toContain("Neue Website\nmit Formular");
  });

  it("AK-11.2 / AK-12.4: zeigt Aktionen nur für aktive Projekte", () => {
    const html = renderToStaticMarkup(
      <ProjectList
        projects={[ACTIVE_PROJECT, CLOSED_PROJECT]}
        customers={CUSTOMERS}
        onEdit={noop}
        onClose={noop}
      />,
    );

    expect(html).toContain('aria-label="Website bearbeiten"');
    expect(html).toContain('aria-label="Website abschliessen"');
    expect(html).not.toContain('aria-label="Archiv bearbeiten"');
    expect(html).not.toContain('aria-label="Archiv abschliessen"');
    expect(html).not.toContain("Wieder öffnen");
  });

  it("behält den Statusfilter für alle, aktive und abgeschlossene Projekte", () => {
    const html = renderToStaticMarkup(
      <ProjectList projects={[ACTIVE_PROJECT]} customers={CUSTOMERS} onEdit={noop} onClose={noop} />,
    );

    expect(html).toContain("Alle Projekte");
    expect(html).toContain("Aktive Projekte");
    expect(html).toContain("Abgeschlossene Projekte");
  });
});

describe("CloseProjectDialog", () => {
  it("AK-12.1: zeigt zuerst nur den Knopf Abschliessen", () => {
    const html = renderToStaticMarkup(
      <CloseProjectDialog project={ACTIVE_PROJECT} onConfirm={noop} />,
    );

    expect(html).toContain("Abschliessen");
    expect(html).not.toContain("Bestätigen");
    expect(html).not.toContain("Abbrechen");
  });
});

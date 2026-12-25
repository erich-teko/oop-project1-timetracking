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
  actualMinutes: 1800,
  budgetPercent: 75,
  isOverBudget: false,
};

const CLOSED_PROJECT = {
  id: 6,
  customerId: 1,
  name: "Archiv",
  description: "",
  targetHours: 12,
  status: "CLOSED",
  actualMinutes: 0,
  budgetPercent: 0,
  isOverBudget: false,
};

const CUSTOMERS = [{ id: 1, displayName: "Muster AG" }];

describe("ProjectList", () => {
  it.each([
    ["AK-13.1 / AK-13.2", 40, 1800, 75, false, "30:00"],
    ["AK-13.3", 40, 2520, 105, true, "42:00"],
    ["AK-13.4", 3, 60, 33, false, "1:00"],
    ["FR-17", 40, 0, 0, false, "0:00"],
    ["FR-17", 40, 2400, 100, false, "40:00"],
  ])("%s: zeigt Ist-Zeit und Backend-Budgetwerte", (_id, targetHours, actualMinutes, budgetPercent, isOverBudget, duration) => {
    const project = { ...ACTIVE_PROJECT, targetHours, actualMinutes, budgetPercent, isOverBudget };
    const html = renderToStaticMarkup(
      <ProjectList projects={[project]} customers={CUSTOMERS} onEdit={noop} onClose={noop} />,
    );
    expect(html).toContain("Ist-Zeit (h:mm)");
    expect(html).toContain(duration);
    expect(html).toContain(`${budgetPercent} %`);
    expect(html).toContain("Muster AG");
    expect(html).toContain("Website");
    expect(html).toContain("Aktiv");
    expect(html).toContain(`>${targetHours}</td>`);
    if (isOverBudget) {
      expect(html).toContain("text-destructive");
      expect(html).toContain("Budget überschritten");
      expect(html).toContain('aria-label="Website bearbeiten"');
    } else {
      expect(html).not.toContain("Budget überschritten");
    }
  });

  it("NFR-12: übernimmt Prozent und Hervorhebung unverändert aus der API", () => {
    const html = renderToStaticMarkup(
      <ProjectList
        projects={[{ ...ACTIVE_PROJECT, actualMinutes: 0, budgetPercent: 137, isOverBudget: true }]}
        customers={CUSTOMERS} onEdit={noop} onClose={noop}
      />,
    );
    expect(html).toContain("137 %");
    expect(html).toContain("Budget überschritten");
  });

  it.each(["ACTIVE", "CLOSED"])("AK-13.5: öffnet vollständige Beschreibung eines %s-Projekts per Details", (status) => {
    const description = `${"A".repeat(995)}\n${"B".repeat(1004)}`;
    const html = renderToStaticMarkup(
      <ProjectList projects={[{ ...ACTIVE_PROJECT, description, status }]} customers={CUSTOMERS} onEdit={noop} onClose={noop} />,
    );
    expect(html).toContain("<details");
    expect(html).toContain("<summary");
    expect(html).toContain("Website – Auftragsbeschreibung anzeigen");
    expect(html).toContain(description);
    expect(html).toContain("whitespace-pre-wrap");
    expect(html).toContain("break-words");
  });

  it("AK-13.5: kennzeichnet eine leere Beschreibung beim Öffnen", () => {
    const html = renderToStaticMarkup(
      <ProjectList projects={[CLOSED_PROJECT]} customers={CUSTOMERS} onEdit={noop} onClose={noop} />,
    );
    expect(html).toContain("Keine Auftragsbeschreibung erfasst.");
    expect(html).toContain("0:00");
    expect(html).toContain("0 %");
    expect(html).toContain("Abgeschlossen");
  });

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

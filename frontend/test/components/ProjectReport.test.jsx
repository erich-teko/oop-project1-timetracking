import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ProjectReport from "../../src/components/ProjectReport.jsx";
import { HOSTING_REPORT } from "../support/projectReportFixture.js";

function render(changes = {}) {
  return renderToStaticMarkup(<ProjectReport report={{ ...HOSTING_REPORT, ...changes }} />);
}

function renderProject(changes) {
  return render({ project: { ...HOSTING_REPORT.project, ...changes } });
}

/** Text der Zellen jeder Zeile in der Liste der Zeiten. */
function entryRows(html) {
  const [body] = html.match(/<tbody[^>]*>.*?<\/tbody>/s);
  return body.match(/<tr[^>]*>.*?<\/tr>/gs)
    .map((row) => row.match(/<td[^>]*>(.*?)<\/td>/gs).map((cell) => cell.replace(/<[^>]+>/g, " ").trim()));
}

/** Werte des Budgets in der Reihenfolge der Anzeige. */
function budgetValues(html) {
  return [...html.matchAll(/<dd[^>]*>(.*?)<\/dd>/g)].map(([, value]) => value.replace(/<[^>]+>/g, " ").trim());
}

function total(html) {
  return html.match(/data-testid="report-total"[^>]*>(.*?)</)[1];
}

describe("ProjectReport (#77)", () => {
  it("AK-25.1: zeigt alle Einträge im Zeitraum und deren Summe", () => {
    const html = render();

    expect(html).toContain("Zeiten vom 01.11.2026 bis 23.11.2026");
    expect(entryRows(html).map(([date, start, end, description]) => [date, start, end, description])).toEqual([
      ["23.11.2026", "13:00", "15:15", "Server eingerichtet"],
      ["23.11.2026", "22:00", "02:00 (24.11.2026)", "Datenbank migriert"],
    ]);
    expect(total(html)).toBe("4:15");
  });

  it("AK-25.2: zeigt Ist-Zeit, Zielstunden und Verbrauch des ganzen Projekts", () => {
    const html = render();

    expect(html).toContain("Ganzes Projekt");
    expect(budgetValues(html)).toEqual(["6:15", "10", "63 %"]);
    expect(html).not.toContain("Budget überschritten");
  });

  it("AK-25.2 / FR-17: hebt einen Verbrauch über 100 % hervor", () => {
    const html = renderProject({ budgetPercent: 105, isOverBudget: true });

    expect(html).toMatch(/text-destructive[^>]*>105 %/);
    expect(html).toContain("Budget überschritten");
  });

  it("AK-25.4: zeigt den Anteil am Zeitraum und darunter die ganze Dauer, wenn sie abweicht", () => {
    const [complete, overnight] = entryRows(render());

    expect(complete.at(-1)).toBe("2:15");
    expect(overnight.at(-1)).toMatch(/^2:00\s+gesamt 4:00$/);
  });

  it("AK-25.5: zeigt oben Kunde, Projektname und Auftragsbeschreibung mit Zeilenumbrüchen", () => {
    const html = render();
    const [header] = html.match(/<header.*?<\/header>/s);

    expect(header).toContain("Meier Hans");
    expect(header).toContain("Hosting</h3>");
    expect(header).toContain("whitespace-pre-wrap");
    expect(header).toContain("Server und Datenbank\nfür den Webshop");
    expect(html.indexOf("<header")).toBeLessThan(html.indexOf("Ganzes Projekt"));
  });

  it("AK-25.5: zeigt ohne Auftragsbeschreibung einen Hinweis", () => {
    expect(renderProject({ description: "" })).toContain("Keine Auftragsbeschreibung erfasst.");
  });

  it("AK-25.1: zeigt ohne Einträge einen Hinweis und die Summe 0:00", () => {
    const html = render({ entries: [], totalMinutes: 0 });

    expect(html).toContain("Keine Zeiten in diesem Zeitraum");
    expect(total(html)).toBe("0:00");
  });

  it("A-18: zeigt bei einer laufenden Zeit als Ende \"läuft\"", () => {
    const running = {
      id: 9, startDate: "2026-11-23", startTime: "08:00", endDate: null, endTime: null,
      isRunning: true, periodMinutes: 75, durationMinutes: 75, description: "Analyse",
    };

    expect(entryRows(render({ entries: [running], totalMinutes: 75 }))).toEqual([
      ["23.11.2026", "08:00", "läuft", "Analyse", "1:15"],
    ]);
  });
});

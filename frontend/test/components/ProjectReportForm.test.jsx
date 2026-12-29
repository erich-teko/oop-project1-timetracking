import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ProjectReportForm from "../../src/components/ProjectReportForm.jsx";

function noop() {}

const PROJECTS = [
  { value: 1, label: "Website (Muster AG)" },
  { value: 2, label: "Hosting (Meier Hans), abgeschlossen" },
];

function render(projects = PROJECTS) {
  return renderToStaticMarkup(<ProjectReportForm projects={projects} today="2026-12-02" onSubmit={noop} onResult={noop} />);
}

describe("ProjectReportForm (#77)", () => {
  it("AK-25.1: bietet Projekt und Zeitraum zur Auswahl an", () => {
    const html = render();

    expect(html).toMatch(/<select[^>]*name="projectId"/);
    expect(html).toContain("Zeitraum</label>");
    expect(html).toContain('id="project-report-period"');
    expect(html).toContain("Auswerten</button>");
  });

  it("A-25: beginnt mit leeren Feldern und ohne Meldungen", () => {
    const html = render();

    expect(html).toContain('<option value="" selected="">Bitte auswählen</option>');
    expect(html).toContain("Zeitraum auswählen</span>");
    expect(html).not.toContain('aria-invalid="true"');
  });

  it("A-25: bietet auch abgeschlossene Projekte an", () => {
    expect(render()).toContain("Hosting (Meier Hans), abgeschlossen</option>");
  });

  it("US-25: sagt ohne Projekte, was zu tun ist", () => {
    expect(render([])).toContain("Es gibt noch kein Projekt.");
    expect(render()).not.toContain("Es gibt noch kein Projekt.");
  });
});

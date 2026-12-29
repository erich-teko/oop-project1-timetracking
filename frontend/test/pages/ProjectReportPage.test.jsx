import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ProjectReportPage, { ProjectReportContent } from "../../src/pages/ProjectReportPage.jsx";
import { ApiError } from "../../src/api/ApiError.js";
import { HOSTING_REPORT } from "../support/projectReportFixture.js";

function noop() {}

describe("ProjectReportPage (#77)", () => {
  it("US-25: ist eine eigene Seite ohne die Wochenauswertung", () => {
    const html = renderToStaticMarkup(<ProjectReportPage />);

    expect(html).toContain("Projektauswertung</h2>");
    expect(html).not.toContain("Wochenauswertung");
  });
});

describe("ProjectReportContent (#77)", () => {
  function renderContent(props) {
    return renderToStaticMarkup(
      <ProjectReportContent
        projects={[{ value: 2, label: "Hosting (Meier Hans)" }]} isLoading={false} loadError={undefined}
        today="2026-12-02" onReload={noop} report={null} onSubmit={noop} onResult={noop} {...props}
      />,
    );
  }

  it("A-25: zeigt zu Beginn nur das Formular", () => {
    const html = renderContent();

    expect(html).toContain("Auswerten</button>");
    expect(html).not.toContain("<article");
  });

  it("AK-25.1: zeigt nach dem Auswerten Formular und Auswertung", () => {
    const html = renderContent({ report: HOSTING_REPORT });

    expect(html).toContain("Auswerten</button>");
    expect(html).toContain("Zeiten vom 01.11.2026 bis 23.11.2026");
  });

  it("US-25: zeigt beim Laden der Projekte eine Ladeanzeige", () => {
    expect(renderContent({ isLoading: true })).toContain("Projekte werden geladen ...");
  });

  it("NFR-03: zeigt einen Fehler beim Laden der Projekte mit Erneut laden", () => {
    const html = renderContent({ projects: [], loadError: new ApiError("Die API ist nicht erreichbar.") });

    expect(html).toContain('role="alert"');
    expect(html).toContain("Die API ist nicht erreichbar.");
    expect(html).toContain("Erneut laden");
  });

  it("NFR-03: behält Formular und Auswertung, wenn das Laden im Hintergrund fehlschlägt", () => {
    const html = renderContent({ report: HOSTING_REPORT, loadError: new ApiError("Die API ist nicht erreichbar.") });

    expect(html).toContain("Auswerten</button>");
    expect(html).toContain("Zeiten vom 01.11.2026 bis 23.11.2026");
    expect(html).not.toContain('role="alert"');
  });
});

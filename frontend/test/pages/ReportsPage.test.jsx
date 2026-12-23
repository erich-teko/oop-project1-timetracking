import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ReportsPage from "../../src/pages/ReportsPage.jsx";
import { WeekReportContent } from "../../src/components/WeekReportSection.jsx";
import { ApiError } from "../../src/api/ApiError.js";
import { WEEK_OF_NOV_23 } from "../support/weekReportFixture.js";

function noop() {}

describe("ReportsPage (#76)", () => {
  it("US-24: zeigt die Wochenauswertung mit der Auswahl der Woche", () => {
    const html = renderToStaticMarkup(<ReportsPage />);

    expect(html).toContain("Auswertungen</h2>");
    expect(html).toContain("Wochenauswertung</h3>");
    expect(html).toContain("Vorherige Woche");
    expect(html).toContain("Nächste Woche");
    expect(html).toContain("Diese Woche");
  });
});

describe("WeekReportContent (#76)", () => {
  function renderContent(props) {
    return renderToStaticMarkup(
      <WeekReportContent
        weekReport={WEEK_OF_NOV_23} isLoading={false} loadError={undefined} onReload={noop} {...props}
      />,
    );
  }

  it("AK-24.1: zeigt die Auswertung", () => {
    expect(renderContent()).toContain("Wochensumme");
  });

  it("US-24: zeigt beim ersten Laden eine Ladeanzeige", () => {
    expect(renderContent({ weekReport: undefined, isLoading: true })).toContain("Auswertung wird geladen ...");
  });

  it("NFR-03: zeigt einen Fehler beim Laden mit Erneut laden", () => {
    const html = renderContent({ loadError: new ApiError("Die API ist nicht erreichbar.") });

    expect(html).toContain('role="alert"');
    expect(html).toContain("Die API ist nicht erreichbar.");
    expect(html).toContain("Erneut laden");
  });
});

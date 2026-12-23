import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TimesPage, { TimesContent } from "../../src/pages/TimesPage.jsx";
import { ApiError } from "../../src/api/ApiError.js";

function noop() {}

const NOV_23 = Object.freeze({
  date: "2026-11-23",
  previousDate: "2026-11-22",
  nextDate: "2026-11-24",
  totalMinutes: 90,
  entries: [
    {
      id: 1, projectId: 1, startDate: "2026-11-23", startTime: "08:00", endDate: "2026-11-23", endTime: "09:30", isRunning: false,
      dayMinutes: 90, durationMinutes: 90, customerName: "Muster AG", projectName: "Website", description: "Analyse",
    },
  ],
});

describe("TimesPage (#75)", () => {
  it("US-23: zeigt den Titel und die Knöpfe zum Blättern", () => {
    const html = renderToStaticMarkup(<TimesPage />);

    expect(html).toContain("Zeiten</h2>");
    expect(html).toContain("Vorheriger Tag");
    expect(html).toContain("Nächster Tag");
  });

  it("US-16: zeigt den Knopf zum Erfassen", () => {
    expect(renderToStaticMarkup(<TimesPage />)).toContain("Zeit erfassen");
  });
});

describe("TimesPage mit initialForm (#63)", () => {
  it("AK-19.2: öffnet direkt das Formular, ohne Liste und Knöpfe zum Blättern", () => {
    const html = renderToStaticMarkup(<TimesPage initialForm={{ entry: NOV_23.entries[0], date: "2026-11-23" }} />);

    expect(html).toContain("Zeiten</h2>");
    expect(html).not.toContain("Vorheriger Tag");
    expect(html).not.toContain("Zeit erfassen");
  });
});

describe("TimesContent (#75)", () => {
  function renderContent(props) {
    return renderToStaticMarkup(
      <TimesContent dayList={NOV_23} isLoading={false} loadError={undefined} onReload={noop} onEdit={noop} onDelete={noop} isDeleting={false} {...props} />,
    );
  }

  it("AK-23.1: zeigt die Tagesliste", () => {
    const html = renderContent();

    expect(html).toContain("Muster AG");
    expect(html).toContain("Tagessumme");
  });

  it("US-23: zeigt beim ersten Laden eine Ladeanzeige", () => {
    expect(renderContent({ dayList: undefined, isLoading: true })).toContain("Zeiten werden geladen ...");
  });

  it.each([
    ["ein neuer Tag lädt", { isLoading: true }],
    ["eine Zeit gelöscht wird", { isDeleting: true }],
  ])("US-17 / US-18: sperrt die Knöpfe der Einträge, solange %s", (_, props) => {
    const html = renderContent(props);

    expect(html).toContain("Muster AG");
    expect(html.match(/<button[^>]*disabled=""/g)).toHaveLength(2);
    expect(renderContent()).not.toContain('disabled=""');
  });

  it("NFR-03: zeigt einen Fehler beim Laden mit Erneut laden", () => {
    const loadError = new ApiError("Die API ist nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.");

    const html = renderContent({ loadError });

    expect(html).toContain('role="alert"');
    expect(html).toContain("Die API ist nicht erreichbar.");
    expect(html).toContain("Erneut laden");
  });
});

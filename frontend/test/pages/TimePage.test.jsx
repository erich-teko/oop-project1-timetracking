import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TimesPage, { DayNavigation, TimesContent } from "../../src/pages/TimesPage.jsx";
import { ApiError } from "../../src/api/ApiError.js";

function noop() {}

const NOV_23 = Object.freeze({
  date: "2026-11-23",
  previousDate: "2026-11-22",
  nextDate: "2026-11-24",
  totalMinutes: 90,
  entries: [
    {
      id: 1, projectId: 1, startTime: "08:00", endDate: "2026-11-23", endTime: "09:30", isRunning: false,
      durationMinutes: 90, customerName: "Muster AG", projectName: "Website", description: "Analyse",
    },
  ],
});

/** Die Knöpfe einer Navigation als React-Elemente, um ihr onClick direkt aufzurufen. */
function navigationButtons(props) {
  const element = DayNavigation({ dayList: NOV_23, onSelect: noop, disabled: false, ...props });
  const [previous, , next] = element.props.children;
  return { previous, next };
}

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

describe("DayNavigation (#75)", () => {
  it("AK-23.5 / NFR-08: zeigt den Tag als TT.MM.JJJJ", () => {
    const html = renderToStaticMarkup(<DayNavigation dayList={NOV_23} onSelect={noop} disabled={false} />);

    expect(html).toContain(">23.11.2026</h3>");
  });

  it("AK-23.5: wählt mit Vorheriger Tag und Nächster Tag die Nachbartage aus dem Backend", () => {
    const onSelect = vi.fn();
    const { previous, next } = navigationButtons({ onSelect });

    previous.props.onClick();
    next.props.onClick();

    expect(onSelect.mock.calls).toEqual([["2026-11-22"], ["2026-11-24"]]);
  });

  it("AK-23.5: sperrt die Knöpfe, solange kein Tag geladen ist", () => {
    const { previous, next } = navigationButtons({ dayList: undefined });

    expect(previous.props.disabled).toBe(true);
    expect(next.props.disabled).toBe(true);
  });

  it("AK-23.5: sperrt die Knöpfe, während ein Tag lädt", () => {
    const { previous, next } = navigationButtons({ disabled: true });

    expect(previous.props.disabled).toBe(true);
    expect(next.props.disabled).toBe(true);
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

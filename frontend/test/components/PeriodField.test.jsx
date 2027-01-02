import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import PeriodField, { PeriodCalendar } from "../../src/components/PeriodField.jsx";

function noop() {}

const TODAY = "2026-12-02";

function renderField(props) {
  return renderToStaticMarkup(
    <PeriodField
      id="period" label="Zeitraum" from="2026-11-01" to="2026-11-30" today={TODAY} onSelect={noop} disabled={false}
      {...props}
    />,
  );
}

function renderCalendar(from, to) {
  return renderToStaticMarkup(<PeriodCalendar from={from} to={to} today={TODAY} onSelect={noop} />);
}

describe("PeriodField (#77)", () => {
  it("NFR-08: zeigt Von- und Bis-Datum als TT.MM.JJJJ", () => {
    expect(renderField()).toContain("01.11.2026 – 30.11.2026</span>");
  });

  it("A-25: zeigt ohne Auswahl einen Platzhalter", () => {
    expect(renderField({ from: "", to: "" })).toContain("Zeitraum auswählen</span>");
  });

  it("verknüpft den Knopf mit Beschriftung und gewähltem Zeitraum", () => {
    const html = renderField();

    expect(html).toContain('id="period-label"');
    expect(html).toContain('for="period"');
    expect(html).toContain('aria-labelledby="period-label period"');
  });

  it("NFR-03: zeigt die Meldung beim Feld und markiert es als ungültig", () => {
    const html = renderField({ from: "", to: "", error: "Bitte einen Zeitraum auswählen." });

    expect(html).toContain('<p id="period-error" class="text-sm text-destructive">Bitte einen Zeitraum auswählen.</p>');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="period-error"');
  });

  it("zeigt ohne Fehler keine Meldung", () => {
    const html = renderField();

    expect(html).toContain('aria-invalid="false"');
    expect(html).not.toContain("period-error");
  });
});

describe("PeriodCalendar (#77)", () => {
  it("AK-25.1: markiert alle Tage des Zeitraums, Woche ab Montag", () => {
    const html = renderCalendar("2026-11-02", "2026-11-06");

    expect(html).toContain("November 2026");
    expect(html.match(/<th aria-label="(.*?)"/)[1]).toBe("Montag");
    expect(html.match(/<td[^>]*data-selected="true"/g)).toHaveLength(5);
  });

  it("A-25: markiert bei einem einzelnen Tag nur diesen", () => {
    expect(renderCalendar("2026-11-23", "2026-11-23").match(/<td[^>]*data-selected="true"/g)).toHaveLength(1);
  });

  it("A-25 / FR-26: beginnt ohne Auswahl mit dem Monat von heute laut Backend", () => {
    const html = renderCalendar("", "");

    expect(html).toContain("Dezember 2026");
    expect(html).toContain("Von-Datum anklicken");
    expect(html).not.toContain('data-selected="true"');
  });
});

import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import WeekReport from "../../src/components/WeekReport.jsx";
import { WEEK_OF_NOV_23 } from "../support/weekReportFixture.js";

function render(weekReport) {
  return renderToStaticMarkup(<WeekReport weekReport={weekReport} />);
}

/** Beschriftung der Balken, zum Beispiel "Montag, 23.11.2026: 3:45". */
function dayLabels(html) {
  return [...html.matchAll(/<li[^>]*title="(.*?)"/g)].map(([, title]) => title);
}

function barHeights(html) {
  return [...html.matchAll(/data-testid="day-bar"[^>]*style="height:(.*?)"/g)].map(([, height]) => height);
}

/** Text der Zellen jeder Zeile in der Liste der Projekte. */
function projectRows(html) {
  const [body] = html.match(/<tbody[^>]*>.*?<\/tbody>/);
  return body.match(/<tr[^>]*>.*?<\/tr>/g)
    .map((row) => row.match(/<td[^>]*>(.*?)<\/td>/g).map((cell) => cell.replace(/<[^>]+>/g, " ").trim().split(/\s{2,}/)));
}

function weekTotal(html) {
  return html.match(/data-testid="week-total"[^>]*>(.*?)</)[1];
}

describe("WeekReport (#76)", () => {
  it("AK-24.1: zeigt die Summe pro Wochentag von Montag bis Sonntag und die Wochensumme", () => {
    const html = render(WEEK_OF_NOV_23);

    expect(dayLabels(html)).toEqual([
      "Montag, 23.11.2026: 3:45",
      "Dienstag, 24.11.2026: 0:00",
      "Mittwoch, 25.11.2026: 0:00",
      "Donnerstag, 26.11.2026: 0:00",
      "Freitag, 27.11.2026: 0:00",
      "Samstag, 28.11.2026: 0:00",
      "Sonntag, 29.11.2026: 2:00",
    ]);
    expect(html).toContain("Wochensumme");
    expect(weekTotal(html)).toBe("5:45");
  });

  it("AK-24.1: zeichnet Balken im Verhältnis zum längsten Tag, ohne Balken für Tage ohne Zeit", () => {
    const [monday, sunday, ...others] = barHeights(render(WEEK_OF_NOV_23));

    expect(monday).toContain("* 1)");
    expect(sunday).toContain(`* ${120 / 225})`);
    expect(others).toEqual([]);
  });

  it("AK-24.2: zeigt pro Projekt Kunde, Dauer und Anteil in der Reihenfolge des Backends", () => {
    expect(projectRows(render(WEEK_OF_NOV_23))).toEqual([
      [["Hosting", "Meier Hans"], ["4:15"], ["74 %"]],
      [["Website", "Muster AG"], ["1:30"], ["26 %"]],
    ]);
  });

  it("AK-24.2: beschriftet den Ring mit den Anteilen und dem Total", () => {
    const html = render(WEEK_OF_NOV_23);

    expect([...html.matchAll(/<text[^>]*>(.*?)<\/text>/g)].map(([, text]) => text)).toEqual(["74 %", "26 %"]);
    expect(html).toMatch(/5:45<\/span><span[^>]*>Total</);
  });

  it("A-23: zeigt ohne Projekte einen Hinweis und trotzdem alle Tage", () => {
    const days = WEEK_OF_NOV_23.days.map(({ date }) => ({ date, totalMinutes: 0 }));

    const html = render({ ...WEEK_OF_NOV_23, totalMinutes: 0, days, projects: [] });

    expect(html).toContain("Keine Zeiten in dieser Woche");
    expect(html).not.toContain("NaN");
    expect(dayLabels(html)).toHaveLength(7);
    expect(barHeights(html)).toEqual([]);
    expect(weekTotal(html)).toBe("0:00");
  });
});

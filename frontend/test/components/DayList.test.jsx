import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import DayList from "../../src/components/DayList.jsx";

function noop() {}

/** Tagesliste vom 23.11.2026, wie sie sortiert vom Backend kommt (AK-23.2, AK-23.3). */
const NOV_23 = Object.freeze({
  date: "2026-11-23",
  previousDate: "2026-11-22",
  nextDate: "2026-11-24",
  totalMinutes: 345,
  entries: [
    {
      id: 2, projectId: 1, startTime: "08:00", endDate: "2026-11-23", endTime: "09:30", isRunning: false,
      durationMinutes: 90, customerName: "Muster AG", projectName: "Website", description: "Anforderungen besprochen",
    },
    {
      id: 3, projectId: 2, startTime: "13:00", endDate: "2026-11-23", endTime: "15:15", isRunning: false,
      durationMinutes: 135, customerName: "Meier Hans", projectName: "Hosting", description: "Server eingerichtet",
    },
    {
      id: 4, projectId: 2, startTime: "22:00", endDate: "2026-11-24", endTime: "02:00", isRunning: false,
      durationMinutes: 240, customerName: "Meier Hans", projectName: "Hosting", description: "Datenbank migriert",
    },
  ],
});

function render(dayList) {
  return renderToStaticMarkup(<DayList dayList={dayList} onEdit={noop} onDelete={noop} />);
}

/** Text der Zellen jeder Zeile im Tabellenkörper, ohne HTML. */
function bodyRows(html) {
  const body = html.match(/<tbody[^>]*>(.*?)<\/tbody>/)[1];
  return body.match(/<tr[^>]*>.*?<\/tr>/g)
    .map((row) => row.match(/<td[^>]*>(.*?)<\/td>/g).map((cell) => cell.replace(/<[^>]+>/g, "")));
}

/** Text der Tagessumme. */
function total(html) {
  return html.match(/data-testid="day-total"[^>]*>(.*?)</)[1];
}

describe("DayList (#75)", () => {
  it("AK-23.1: zeigt pro Eintrag Beginn, Ende, Dauer, Kunde, Projekt und Beschreibung", () => {
    const html = render(NOV_23);

    for (const heading of ["Beginn", "Ende", "Dauer", "Kunde", "Projekt", "Beschreibung"]) {
      expect(html).toContain(`>${heading}</th>`);
    }
    expect(bodyRows(html)[0].slice(0, 6)).toEqual(["08:00", "09:30", "1:30", "Muster AG", "Website", "Anforderungen besprochen"]);
  });

  it("AK-23.1: übernimmt die Reihenfolge des Backends unverändert", () => {
    expect(bodyRows(render(NOV_23)).map((cells) => cells[0])).toEqual(["08:00", "13:00", "22:00"]);
  });

  it("AK-23.2: zeigt die Tagessumme als h:mm", () => {
    const html = render({ ...NOV_23, entries: NOV_23.entries.slice(0, 2), totalMinutes: 225 });

    expect(html).toContain("Tagessumme");
    expect(total(html)).toBe("3:45");
  });

  it("AK-23.3: zeigt beim Eintrag über Mitternacht das Ende mit Datum und die ganze Dauer", () => {
    expect(bodyRows(render(NOV_23))[2].slice(0, 3)).toEqual(["22:00", "02:00 (24.11.2026)", "4:00"]);
  });

  it("AK-23.3: zeigt ohne Einträge den Hinweis und trotzdem die Tagessumme", () => {
    const html = render({ ...NOV_23, date: "2026-11-24", entries: [], totalMinutes: 120 });

    expect(html).toContain("Keine Zeiten an diesem Tag");
    expect(html).not.toContain("<table");
    expect(total(html)).toBe("2:00");
  });

  it("AK-23.4: zeigt bei einer laufenden Zeit das Ende läuft", () => {
    const running = {
      id: 9, projectId: 1, startTime: "08:00", endDate: null, endTime: null, isRunning: true,
      durationMinutes: 150, customerName: "Muster AG", projectName: "Website", description: "Analyse",
    };

    const html = render({ ...NOV_23, entries: [running], totalMinutes: 150 });

    expect(bodyRows(html)[0].slice(0, 3)).toEqual(["08:00", "läuft", "2:30"]);
  });

  it("AK-17.3 / AK-18.3: bietet Bearbeiten und Löschen nur für Zeiten aktiver Projekte an", () => {
    const [first, second] = NOV_23.entries;
    const html = render({ ...NOV_23, entries: [{ ...first, projectClosed: true }, { ...second, projectClosed: false }] });
    const actions = bodyRows(html).map((cells) => cells[6]);

    expect(actions[0]).toBe("");
    expect(actions[1]).toBe("BearbeitenLöschen");
    expect(html).toContain('aria-label="Hosting ab 13:00 bearbeiten"');
    expect(html).toContain('aria-label="Hosting ab 13:00 löschen"');
  });
});

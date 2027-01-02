import { describe, expect, it } from "vitest";
import { dateFromIso, isoFromDate, periodFromRange, rangeFromPeriod, weekdayOf } from "../../src/lib/calendarDate.js";

describe("calendarDate (#63)", () => {
  it("AK-23.5: wandelt einen Tag in ein Date des Kalenders um", () => {
    const date = dateFromIso("2026-11-23");

    expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([2026, 10, 23, 0]);
  });

  it.each([
    ["Jahreswechsel", "2027-01-01"],
    ["Schalttag", "2028-02-29"],
    ["Umstellung auf Sommerzeit", "2026-03-29"],
    ["Umstellung auf Winterzeit", "2026-10-25"],
  ])("FR-26: behält den Tag in beide Richtungen: %s", (_label, isoDate) => {
    expect(isoFromDate(dateFromIso(isoDate))).toBe(isoDate);
  });

  it("FR-26: nimmt den Tag auch kurz vor Mitternacht nach lokaler Zeit", () => {
    expect(isoFromDate(new Date(2026, 10, 23, 23, 59))).toBe("2026-11-23");
  });

  it("NFR-08: nennt den Wochentag kurz auf Deutsch", () => {
    expect(weekdayOf("2026-11-23")).toBe("Mo");
  });
});

describe("Zeitraum im Kalender (#77)", () => {
  it.each([
    ["mehrere Tage", { from: "2026-11-01", to: "2026-11-30" }],
    ["ein einzelner Tag", { from: "2026-11-23", to: "2026-11-23" }],
  ])("AK-25.1 / A-25: behält den Zeitraum in beide Richtungen: %s", (_label, period) => {
    expect(periodFromRange(rangeFromPeriod(period))).toEqual(period);
  });

  it("A-25: ist ohne Auswahl leer", () => {
    expect(rangeFromPeriod({ from: "", to: "" })).toBeUndefined();
  });

  it("A-25: wartet nach dem ersten Klick auf das Ende", () => {
    expect(periodFromRange({ from: new Date(2026, 10, 1), to: undefined })).toBeNull();
  });
});

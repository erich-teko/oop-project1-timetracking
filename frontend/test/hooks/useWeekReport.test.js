import { describe, expect, it } from "vitest";
import { isWeekReportKeyOf, weekReportKey } from "../../src/hooks/useWeekReport.js";

const ANNA = { id: 1, username: "anna.muster" };
const MAX = { id: 2, username: "max.muster" };

describe("weekReportKey (#76)", () => {
  it("FR-01: gibt jedem Benutzer einen eigenen Schlüssel", () => {
    expect(weekReportKey(ANNA, "2026-11-23")).toEqual(["/reports/week", 1, "2026-11-23"]);
    expect(weekReportKey(MAX, "2026-11-23")).toEqual(["/reports/week", 2, "2026-11-23"]);
  });

  it("A-23: verwendet ohne Datum null für die aktuelle Woche", () => {
    expect(weekReportKey(ANNA)).toEqual(["/reports/week", 1, null]);
  });

  it("lädt ohne angemeldeten Benutzer nichts", () => {
    expect(weekReportKey(null, "2026-11-23")).toBeNull();
  });
});

describe("isWeekReportKeyOf (#61)", () => {
  it("US-24 / FR-01: trifft jede Woche des Benutzers, aber keine fremde und keine anderen Daten", () => {
    const isKeyOfAnna = isWeekReportKeyOf(ANNA);

    expect(isKeyOfAnna(weekReportKey(ANNA))).toBe(true);
    expect(isKeyOfAnna(weekReportKey(ANNA, "2026-11-23"))).toBe(true);
    expect(isKeyOfAnna(weekReportKey(MAX))).toBe(false);
    expect(isKeyOfAnna(["/projects", 1])).toBe(false);
    expect(isWeekReportKeyOf(null)(weekReportKey(ANNA))).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { dayListKey, isDayListKeyOf } from "../../src/hooks/useDayList.js";

describe("dayListKey (#75)", () => {
  it("FR-01: gibt jedem Benutzer einen eigenen Schlüssel", () => {
    const anna = dayListKey({ id: 1, username: "anna.muster" }, "2026-11-23");
    const max = dayListKey({ id: 2, username: "max.muster" }, "2026-11-23");

    expect(anna).toEqual(["/time-entries/day", 1, "2026-11-23"]);
    expect(max).toEqual(["/time-entries/day", 2, "2026-11-23"]);
  });

  it("AK-23.5: gibt jedem Tag einen eigenen Schlüssel", () => {
    const user = { id: 1, username: "anna.muster" };

    expect(dayListKey(user, "2026-11-22")).not.toEqual(dayListKey(user, "2026-11-23"));
  });

  it("US-23: verwendet ohne Datum null für heute", () => {
    expect(dayListKey({ id: 1, username: "anna.muster" })).toEqual(["/time-entries/day", 1, null]);
  });

  it("lädt ohne angemeldeten Benutzer nichts", () => {
    expect(dayListKey(null, "2026-11-23")).toBeNull();
  });
});

describe("isDayListKeyOf (#63)", () => {
  const anna = { id: 1, username: "anna.muster" };

  it("AK-17.1: trifft die Tageslisten aller Tage des Benutzers", () => {
    const matches = isDayListKeyOf(anna);

    expect(matches(dayListKey(anna))).toBe(true);
    expect(matches(dayListKey(anna, "2026-11-23"))).toBe(true);
  });

  it("FR-01: trifft weder andere Benutzer noch andere Daten", () => {
    const matches = isDayListKeyOf(anna);

    expect(matches(dayListKey({ id: 2, username: "max.muster" }, "2026-11-23"))).toBe(false);
    expect(matches(["/projects", 1])).toBe(false);
    expect(matches("/time-entries/day")).toBe(false);
  });
});

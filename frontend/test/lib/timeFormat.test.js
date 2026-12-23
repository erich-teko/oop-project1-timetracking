import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDuration,
  formatEntryEnd,
  formatEntryStart,
  isPartOfEntry,
  openReminderText,
  RUNNING_LABEL,
  runningSinceText,
} from "../../src/lib/timeFormat.js";

describe("timeFormat (#75)", () => {
  describe("formatDuration", () => {
    it.each([
      [225, "3:45"],
      [90, "1:30"],
      [120, "2:00"],
      [5, "0:05"],
      [0, "0:00"],
      [1560, "26:00"],
    ])("AK-23.2 / NFR-08: zeigt %i Minuten als %s", (minutes, text) => {
      expect(formatDuration(minutes)).toBe(text);
    });
  });

  describe("formatDate", () => {
    it("NFR-08: zeigt 2026-11-23 als 23.11.2026", () => {
      expect(formatDate("2026-11-23")).toBe("23.11.2026");
    });

    it("gibt einen unerwarteten Wert unverändert zurück", () => {
      expect(formatDate("morgen")).toBe("morgen");
    });
  });

  describe("formatEntryStart", () => {
    const entry = { startDate: "2026-11-23", startTime: "22:00" };

    it("AK-23.1: zeigt bei einem Beginn am selben Tag nur die Uhrzeit", () => {
      expect(formatEntryStart(entry, "2026-11-23")).toBe("22:00");
    });

    it("AK-23.3: zeigt bei einem Beginn am Vortag das Datum dazu", () => {
      expect(formatEntryStart(entry, "2026-11-24")).toBe("22:00 (23.11.2026)");
    });
  });

  it("AK-23.3: erkennt, ob nur ein Teil des Eintrags zum Tag zählt", () => {
    expect(isPartOfEntry({ dayMinutes: 120, durationMinutes: 240 })).toBe(true);
    expect(isPartOfEntry({ dayMinutes: 90, durationMinutes: 90 })).toBe(false);
  });

  describe("formatEntryEnd", () => {
    const LIST_DATE = "2026-11-23";

    it("AK-23.1: zeigt bei einem Ende am selben Tag nur die Uhrzeit", () => {
      const entry = { isRunning: false, endDate: "2026-11-23", endTime: "09:30" };

      expect(formatEntryEnd(entry, LIST_DATE)).toBe("09:30");
    });

    it("AK-23.3: zeigt bei einem Ende am nächsten Tag das Datum dazu", () => {
      const entry = { isRunning: false, endDate: "2026-11-24", endTime: "02:00" };

      expect(formatEntryEnd(entry, LIST_DATE)).toBe("02:00 (24.11.2026)");
    });

    it("AK-23.4: zeigt bei einer laufenden Zeit läuft", () => {
      const entry = { isRunning: true, endDate: null, endTime: null };

      expect(formatEntryEnd(entry, LIST_DATE)).toBe("läuft");
      expect(RUNNING_LABEL).toBe("läuft");
    });
  });

  describe("openReminderText", () => {
    it("AK-19.1: zeigt Offene Zeit seit 22.11.2026 17:00", () => {
      expect(openReminderText({ id: 7, date: "2026-11-22", startTime: "17:00" }))
        .toBe("Offene Zeit seit 22.11.2026 17:00");
    });
  });
});

describe("runningSinceText (#61)", () => {
  it("US-15 / NFR-08: nennt Datum und Uhrzeit des Beginns", () => {
    expect(runningSinceText({ startDate: "2026-11-23", startTime: "08:00" })).toBe("läuft seit 23.11.2026 08:00");
  });
});

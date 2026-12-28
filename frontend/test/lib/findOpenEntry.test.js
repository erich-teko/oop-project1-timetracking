import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/api/ApiError.js";
import { findOpenEntry } from "../../src/lib/findOpenEntry.js";

const REMINDER = Object.freeze({ id: 7, date: "2026-11-22", startTime: "17:00" });
const OPEN = Object.freeze({ id: 7, startTime: "17:00", isRunning: true });

describe("findOpenEntry (#63)", () => {
  it("AK-19.2: findet die offene Zeit in der Tagesliste ihres Beginns", async () => {
    const loadDayList = vi.fn().mockResolvedValue({ entries: [{ id: 6, isRunning: false }, OPEN] });

    await expect(findOpenEntry({ reminder: REMINDER, loadDayList })).resolves.toEqual({ entry: OPEN, error: null });
    expect(loadDayList).toHaveBeenCalledWith("2026-11-22");
  });

  it("AK-19.3: findet nichts, wenn die Zeit inzwischen beendet ist", async () => {
    const loadDayList = async () => ({ entries: [{ ...OPEN, isRunning: false }] });

    await expect(findOpenEntry({ reminder: REMINDER, loadDayList })).resolves.toEqual({ entry: undefined, error: null });
  });

  it("NFR-03: meldet einen Fehler beim Laden", async () => {
    const loadDayList = vi.fn().mockRejectedValue(new ApiError("Die API ist nicht erreichbar."));

    await expect(findOpenEntry({ reminder: REMINDER, loadDayList })).resolves.toEqual({
      entry: undefined, error: "Die API ist nicht erreichbar.",
    });
  });
});

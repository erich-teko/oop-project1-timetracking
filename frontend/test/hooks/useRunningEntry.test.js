import { describe, expect, it } from "vitest";
import { runningEntryKey } from "../../src/hooks/useRunningEntry.js";

describe("runningEntryKey (#61)", () => {
  it("FR-01: gibt jedem Benutzer einen eigenen Schlüssel", () => {
    const anna = runningEntryKey({ id: 1, username: "anna.muster" });
    const max = runningEntryKey({ id: 2, username: "max.muster" });

    expect(anna).toEqual(["/time-entries/running", 1]);
    expect(max).toEqual(["/time-entries/running", 2]);
  });

  it("lädt ohne angemeldeten Benutzer nichts", () => {
    expect(runningEntryKey(null)).toBeNull();
  });
});

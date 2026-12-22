import { describe, expect, it } from "vitest";
import { openReminderKey } from "../../src/hooks/useOpenEntryReminder.js";

describe("openReminderKey (#75)", () => {
  it("FR-01: gibt jedem Benutzer einen eigenen Schlüssel", () => {
    const anna = openReminderKey({ id: 1, username: "anna.muster" });
    const max = openReminderKey({ id: 2, username: "max.muster" });

    expect(anna).toEqual(["/time-entries/open-reminder", 1]);
    expect(max).toEqual(["/time-entries/open-reminder", 2]);
  });

  it("lädt ohne angemeldeten Benutzer nichts", () => {
    expect(openReminderKey(null)).toBeNull();
  });
});

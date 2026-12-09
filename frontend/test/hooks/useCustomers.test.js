import { describe, expect, it } from "vitest";
import { customersKey } from "../../src/hooks/useCustomers.js";

describe("customersKey", () => {
  it("FR-01: gibt jedem Benutzer einen eigenen Schlüssel", () => {
    const anna = customersKey({ id: 1, username: "anna.muster" });
    const max = customersKey({ id: 2, username: "max.muster" });

    expect(anna).toEqual(["/customers", 1]);
    expect(max).toEqual(["/customers", 2]);
    expect(anna).not.toEqual(max);
  });

  it("lädt ohne angemeldeten Benutzer nichts", () => {
    expect(customersKey(null)).toBeNull();
  });
});

import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/api/ApiError.js";
import { removeCustomer } from "../../src/lib/removeCustomer.js";

const MUSTER_AG = Object.freeze({ id: 4, displayName: "Muster AG" });

describe("removeCustomer", () => {
  it("AK-09.1: löscht den Kunden über seine ID", async () => {
    const remove = vi.fn().mockResolvedValue(undefined);

    const outcome = await removeCustomer({ customer: MUSTER_AG, remove });

    expect(remove).toHaveBeenCalledWith(4);
    expect(outcome).toEqual({ error: null });
  });

  it("AK-09.2: gibt die Meldung bei einem Kunden mit Projekten unverändert weiter", async () => {
    const remove = vi.fn().mockRejectedValue(
      new ApiError("Kunde hat noch Projekte und kann nicht gelöscht werden", { status: 409 }),
    );

    const outcome = await removeCustomer({ customer: MUSTER_AG, remove });

    expect(outcome).toEqual({ error: "Kunde hat noch Projekte und kann nicht gelöscht werden" });
  });

  it("NFR-03: zeigt bei einem unerwarteten Fehler keine technischen Details", async () => {
    const remove = vi.fn().mockRejectedValue(new TypeError("Cannot read properties of undefined"));

    const outcome = await removeCustomer({ customer: MUSTER_AG, remove });

    expect(outcome.error).toBe("Ein unerwarteter Fehler ist aufgetreten. Bitte später erneut versuchen.");
  });
});

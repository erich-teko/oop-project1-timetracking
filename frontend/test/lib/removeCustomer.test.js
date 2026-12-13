import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/api/ApiError.js";
import { removeCustomer } from "../../src/lib/removeCustomer.js";

const MUSTER_AG = Object.freeze({ id: 4, displayName: "Muster AG" });

async function noReload() {}

describe("removeCustomer", () => {
  it("AK-09.1: löscht den Kunden über seine ID", async () => {
    const remove = vi.fn().mockResolvedValue(undefined);

    const outcome = await removeCustomer({ customer: MUSTER_AG, remove, reload: noReload });

    expect(remove).toHaveBeenCalledWith(4);
    expect(outcome).toEqual({ error: null });
  });

  it("AK-09.2: gibt die Meldung bei einem Kunden mit Projekten unverändert weiter", async () => {
    const remove = vi.fn().mockRejectedValue(
      new ApiError("Kunde hat noch Projekte und kann nicht gelöscht werden", { status: 409 }),
    );

    const outcome = await removeCustomer({ customer: MUSTER_AG, remove, reload: noReload });

    expect(outcome).toEqual({ error: "Kunde hat noch Projekte und kann nicht gelöscht werden" });
  });

  it("NFR-03: zeigt bei einem unerwarteten Fehler keine technischen Details", async () => {
    const remove = vi.fn().mockRejectedValue(new TypeError("Cannot read properties of undefined"));

    const outcome = await removeCustomer({ customer: MUSTER_AG, remove, reload: noReload });

    expect(outcome.error).toBe("Ein unerwarteter Fehler ist aufgetreten. Bitte später erneut versuchen.");
  });

  it("US-09: meldet sich erst zurück, wenn die Liste neu geladen ist", async () => {
    const steps = [];
    const remove = vi.fn(async () => {
      steps.push("gelöscht");
    });
    const reload = vi.fn(async () => {
      await Promise.resolve();
      steps.push("neu geladen");
    });

    await removeCustomer({ customer: MUSTER_AG, remove, reload });
    steps.push("fertig");

    expect(steps).toEqual(["gelöscht", "neu geladen", "fertig"]);
  });

  it("AK-09.2: lädt die Liste auch nach einem Fehler neu", async () => {
    const remove = vi.fn().mockRejectedValue(
      new ApiError("Kunde hat noch Projekte und kann nicht gelöscht werden", { status: 409 }),
    );
    const reload = vi.fn().mockResolvedValue(undefined);

    await removeCustomer({ customer: MUSTER_AG, remove, reload });

    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("US-09: wirft nicht, wenn das Neuladen scheitert, damit die Seite die Knöpfe wieder freigibt", async () => {
    const remove = vi.fn().mockResolvedValue(undefined);
    const reload = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));

    const outcome = await removeCustomer({ customer: MUSTER_AG, remove, reload });

    expect(outcome.error).toBe("Ein unerwarteter Fehler ist aufgetreten. Bitte später erneut versuchen.");
  });

  it("AK-09.2: behält die Meldung des Löschens, wenn danach auch das Neuladen scheitert", async () => {
    const remove = vi.fn().mockRejectedValue(
      new ApiError("Kunde hat noch Projekte und kann nicht gelöscht werden", { status: 409 }),
    );
    const reload = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));

    const outcome = await removeCustomer({ customer: MUSTER_AG, remove, reload });

    expect(outcome.error).toBe("Kunde hat noch Projekte und kann nicht gelöscht werden");
  });
});

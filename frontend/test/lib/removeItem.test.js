import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/api/ApiError.js";
import { removeItem } from "../../src/lib/removeItem.js";

const MUSTER_AG = Object.freeze({ id: 4, displayName: "Muster AG" });

async function noReload() {}

describe("removeItem", () => {
  it("AK-09.1: löscht den Kunden über seine ID", async () => {
    const remove = vi.fn().mockResolvedValue(undefined);

    const outcome = await removeItem({ item: MUSTER_AG, remove, reload: noReload });

    expect(remove).toHaveBeenCalledWith(4);
    expect(outcome).toEqual({ error: null });
  });

  it("AK-09.2: gibt die Meldung bei einem Kunden mit Projekten unverändert weiter", async () => {
    const remove = vi.fn().mockRejectedValue(
      new ApiError("Kunde hat noch Projekte und kann nicht gelöscht werden", { status: 409 }),
    );

    const outcome = await removeItem({ item: MUSTER_AG, remove, reload: noReload });

    expect(outcome).toEqual({ error: "Kunde hat noch Projekte und kann nicht gelöscht werden" });
  });

  it("AK-18.3: gibt die Meldung bei einem abgeschlossenen Projekt unverändert weiter", async () => {
    const message = "Zeiten eines abgeschlossenen Projekts lassen sich nicht verändern.";
    const remove = vi.fn().mockRejectedValue(new ApiError(message, { status: 409 }));

    const outcome = await removeItem({ item: { id: 5 }, remove, reload: noReload });

    expect(remove).toHaveBeenCalledWith(5);
    expect(outcome).toEqual({ error: message });
  });

  it("NFR-03: zeigt bei einem unerwarteten Fehler keine technischen Details", async () => {
    const remove = vi.fn().mockRejectedValue(new TypeError("Cannot read properties of undefined"));

    const outcome = await removeItem({ item: MUSTER_AG, remove, reload: noReload });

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

    await removeItem({ item: MUSTER_AG, remove, reload });
    steps.push("fertig");

    expect(steps).toEqual(["gelöscht", "neu geladen", "fertig"]);
  });

  it("AK-09.2: lädt die Liste auch nach einem Fehler neu", async () => {
    const remove = vi.fn().mockRejectedValue(
      new ApiError("Kunde hat noch Projekte und kann nicht gelöscht werden", { status: 409 }),
    );
    const reload = vi.fn().mockResolvedValue(undefined);

    await removeItem({ item: MUSTER_AG, remove, reload });

    expect(reload).toHaveBeenCalledTimes(1);
  });
});

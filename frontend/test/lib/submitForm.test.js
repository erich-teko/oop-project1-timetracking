import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/api/ApiError.js";
import { GENERAL_ERROR } from "../../src/lib/formErrors.js";
import { submitForm } from "../../src/lib/submitForm.js";

const FIELDS = ["companyName", "zip"];

/** Eingaben aus AK-05.1. */
const MUSTER_AG = Object.freeze({ type: "company", companyName: "Muster AG", zip: "6003" });

const noErrors = () => ({});

describe("submitForm", () => {
  it("AK-05.1: sendet gültige Eingaben und liefert die Antwort der API", async () => {
    const saved = { id: 1, displayName: "Muster AG" };
    const submit = vi.fn().mockResolvedValue(saved);

    const outcome = await submitForm({ values: MUSTER_AG, validate: noErrors, submit, fieldNames: FIELDS });

    expect(submit).toHaveBeenCalledWith(MUSTER_AG);
    expect(outcome).toEqual({ result: saved, errors: {} });
  });

  it("AK-05.2: sendet bei einem Fehler in der Eingabe keine Anfrage", async () => {
    const submit = vi.fn();
    const validate = () => ({ companyName: "Bitte einen Firmennamen eingeben." });

    const outcome = await submitForm({ values: MUSTER_AG, validate, submit, fieldNames: FIELDS });

    expect(submit).not.toHaveBeenCalled();
    expect(outcome).toEqual({ result: null, errors: { companyName: "Bitte einen Firmennamen eingeben." } });
  });

  it("AK-05.3: zeigt den Fehler der API beim Feld", async () => {
    const submit = vi.fn().mockRejectedValue(new ApiError("PLZ muss 4 Ziffern haben", { status: 400, field: "zip" }));

    const outcome = await submitForm({ values: MUSTER_AG, validate: noErrors, submit, fieldNames: FIELDS });

    expect(outcome).toEqual({ result: null, errors: { zip: "PLZ muss 4 Ziffern haben" } });
  });

  it("AK-07.3: zeigt einen Fehler ohne Feld allgemein", async () => {
    const submit = vi.fn().mockRejectedValue(
      new ApiError("Die Art des Kunden lässt sich nicht ändern.", { status: 409 }),
    );

    const outcome = await submitForm({ values: MUSTER_AG, validate: noErrors, submit, fieldNames: FIELDS });

    expect(outcome.errors).toEqual({ [GENERAL_ERROR]: "Die Art des Kunden lässt sich nicht ändern." });
  });

  it("NFR-03: zeigt eine API-Meldung zu einem fremden Feld allgemein", async () => {
    const submit = vi.fn().mockRejectedValue(new ApiError("Ungültig.", { status: 400, field: "unbekannt" }));

    const outcome = await submitForm({ values: MUSTER_AG, validate: noErrors, submit, fieldNames: FIELDS });

    expect(outcome.errors).toEqual({ [GENERAL_ERROR]: "Ungültig." });
  });
});

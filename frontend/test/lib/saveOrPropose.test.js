import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/api/ApiError.js";
import { saveOrPropose } from "../../src/lib/saveOrPropose.js";

const MESSAGE = "Die Zeit überschneidet sich mit anderen Einträgen. Bitte die Korrekturen bestätigen.";
const CORRECTIONS = Object.freeze([
  { kind: "trimEnd", entryId: 3, description: "08:00–09:30 wird auf 08:00–09:00 gekürzt" },
  { kind: "moveStart", entryId: 4, description: "09:45–10:30 beginnt neu um 10:00" },
]);

describe("saveOrPropose (#63)", () => {
  it("AK-20.5: liefert ohne Überschneidung die gespeicherte Zeit", async () => {
    const saved = { entry: { id: 5 }, corrections: [] };

    await expect(saveOrPropose(async () => saved)).resolves.toEqual({ saved, proposal: null });
  });

  it("AK-20.6: liefert bei einer Überschneidung den Vorschlag mit allen Korrekturen", async () => {
    const save = vi.fn().mockRejectedValue(
      new ApiError(MESSAGE, { status: 409, details: { corrections: CORRECTIONS, fingerprint: "abc" } }),
    );

    await expect(saveOrPropose(save)).resolves.toEqual({
      saved: null,
      proposal: { message: MESSAGE, corrections: CORRECTIONS, fingerprint: "abc" },
    });
  });

  it("AK-22.2: gibt die Ablehnung bei einem abgeschlossenen Projekt als Fehler weiter, ohne Vorschlag", async () => {
    const rejection = new ApiError("Der Eintrag gehört zu einem abgeschlossenen Projekt.", { status: 409 });

    await expect(saveOrPropose(vi.fn().mockRejectedValue(rejection))).rejects.toBe(rejection);
  });

  it("NFR-03: gibt unerwartete Fehler weiter", async () => {
    const failure = new TypeError("Cannot read properties of undefined");

    await expect(saveOrPropose(vi.fn().mockRejectedValue(failure))).rejects.toBe(failure);
  });
});

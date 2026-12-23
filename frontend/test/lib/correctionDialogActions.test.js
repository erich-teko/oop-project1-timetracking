import { describe, expect, it, vi } from "vitest";
import { correctionDialogActions } from "../../src/lib/correctionDialogActions.js";

const PROPOSAL = Object.freeze({ message: "Bitte bestätigen.", corrections: [], fingerprint: "abc" });

function createActions(isSubmitting = false) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const actions = correctionDialogActions({ proposal: PROPOSAL, isSubmitting, onConfirm, onCancel });
  return { actions, onConfirm, onCancel };
}

describe("correctionDialogActions (#63)", () => {
  it("AK-21.1: Übernehmen bestätigt den angezeigten Vorschlag", () => {
    const { actions, onConfirm, onCancel } = createActions();

    actions.confirm();

    expect(onConfirm).toHaveBeenCalledWith("abc");
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("AK-21.2: Abbrechen schliesst den Dialog, ohne zu speichern", () => {
    const { actions, onConfirm, onCancel } = createActions();

    actions.changeOpen(false);

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("AK-21.2: während des Speicherns lässt sich nicht mehr abbrechen", () => {
    const { actions, onCancel } = createActions(true);

    actions.changeOpen(false);

    expect(onCancel).not.toHaveBeenCalled();
  });
});

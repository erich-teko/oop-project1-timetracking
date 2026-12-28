import { describe, expect, it, vi } from "vitest";
import { deleteDialogActions } from "../../src/lib/deleteDialogActions.js";

const MUSTER_AG = Object.freeze({ id: 1, displayName: "Muster AG" });

function createActions() {
  const onConfirm = vi.fn();
  const setOpen = vi.fn();
  const actions = deleteDialogActions({ item: MUSTER_AG, onConfirm, setOpen });
  return { actions, onConfirm, setOpen };
}

describe("deleteDialogActions", () => {
  it("AK-09.1: Löschen schliesst den Dialog und meldet den Kunden", () => {
    const { actions, onConfirm, setOpen } = createActions();

    actions.confirm();

    expect(setOpen).toHaveBeenCalledWith(false);
    expect(onConfirm).toHaveBeenCalledWith(MUSTER_AG);
  });

  it("AK-09.3: Abbrechen schliesst den Dialog und behält den Kunden", () => {
    const { actions, onConfirm, setOpen } = createActions();

    actions.changeOpen(false);

    expect(setOpen).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("AK-18.1 / AK-18.2: meldet auch eine Zeit nur nach der Bestätigung", () => {
    const entry = Object.freeze({ id: 5, projectName: "Website", startTime: "13:00" });
    const onConfirm = vi.fn();
    const actions = deleteDialogActions({ item: entry, onConfirm, setOpen: vi.fn() });

    actions.changeOpen(false);
    expect(onConfirm).not.toHaveBeenCalled();

    actions.confirm();
    expect(onConfirm).toHaveBeenCalledWith(entry);
  });

  it("US-09: öffnet die Rückfrage, ohne schon zu löschen", () => {
    const { actions, onConfirm, setOpen } = createActions();

    actions.changeOpen(true);

    expect(setOpen).toHaveBeenCalledWith(true);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

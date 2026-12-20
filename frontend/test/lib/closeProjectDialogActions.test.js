import { describe, expect, it, vi } from "vitest";
import { closeProjectDialogActions } from "../../src/lib/closeProjectDialogActions.js";

const PROJECT = { id: 5, name: "Website" };

describe("closeProjectDialogActions", () => {
  it("AK-12.1: bestätigt den Projektabschluss und schliesst den Dialog", () => {
    const onConfirm = vi.fn();
    const setOpen = vi.fn();
    const actions = closeProjectDialogActions({ project: PROJECT, onConfirm, setOpen });

    actions.confirm();

    expect(setOpen).toHaveBeenCalledWith(false);
    expect(onConfirm).toHaveBeenCalledWith(PROJECT);
  });

  it("AK-12.1: bricht ab, ohne den Projektabschluss auszulösen", () => {
    const onConfirm = vi.fn();
    const setOpen = vi.fn();
    const actions = closeProjectDialogActions({ project: PROJECT, onConfirm, setOpen });

    actions.changeOpen(false);

    expect(setOpen).toHaveBeenCalledWith(false);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});

import { describe, expect, it, vi } from "vitest";
import { submitOnCtrlEnter } from "../../src/lib/submitOnCtrlEnter.js";

function keyEvent(keys) {
  return {
    key: "Enter", ctrlKey: false, metaKey: false,
    preventDefault: vi.fn(), currentTarget: { form: { requestSubmit: vi.fn() } }, ...keys,
  };
}

describe("submitOnCtrlEnter (#61, US-14)", () => {
  it.each([["Ctrl+Enter", { ctrlKey: true }], ["Cmd+Enter", { metaKey: true }]])("NFR-07: %s sendet das Formular ab", (_, keys) => {
    const event = keyEvent(keys);

    submitOnCtrlEnter(event);

    expect(event.currentTarget.form.requestSubmit).toHaveBeenCalledOnce();
    expect(event.preventDefault).toHaveBeenCalledOnce();
  });

  it.each([["Enter", {}], ["Ctrl+A", { key: "a", ctrlKey: true }]])("A-22: %s bleibt eine normale Eingabe", (_, keys) => {
    const event = keyEvent(keys);

    submitOnCtrlEnter(event);

    expect(event.currentTarget.form.requestSubmit).not.toHaveBeenCalled();
    expect(event.preventDefault).not.toHaveBeenCalled();
  });
});

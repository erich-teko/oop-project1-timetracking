import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/api/ApiError.js";
import { runAndReload } from "../../src/lib/runAndReload.js";

describe("runAndReload (#61)", () => {
  it("AK-19.3 / AK-23.4: lädt nach dem Stoppen neu und liefert die Meldung", async () => {
    const calls = [];
    const change = async () => {
      calls.push("stop");
      return { message: "Website gestoppt" };
    };
    const reload = async () => calls.push("reload");

    await expect(runAndReload(change, reload)).resolves.toEqual({ message: "Website gestoppt" });
    expect(calls).toEqual(["stop", "reload"]);
  });

  it("AK-15.3: lädt auch nach einem Fehler neu und gibt den Fehler weiter", async () => {
    const error = new ApiError("Es läuft keine Zeit", { status: 409 });
    const reload = vi.fn().mockResolvedValue(undefined);

    await expect(runAndReload(() => Promise.reject(error), reload)).rejects.toBe(error);
    expect(reload).toHaveBeenCalledOnce();
  });
});

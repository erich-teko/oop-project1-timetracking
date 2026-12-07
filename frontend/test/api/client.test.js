import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function getClient(baseUrl = "/api") {
  if (baseUrl === null) {
    vi.stubEnv("VITE_API_BASE_URL", "");
  } else {
    vi.stubEnv("VITE_API_BASE_URL", baseUrl);
  }
  return import("../../src/api/client.js");
}

describe("API-Client", () => {
  it("meldet eine fehlende API-Adresse", async () => {
    const { apiGet } = await getClient(null);
    await expect(apiGet("/health")).rejects.toThrow("API-Adresse ist nicht konfiguriert");
  });

  it("liest eine erfolgreiche JSON-Antwort", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ status: "ok" }),
    }));
    const { apiGet } = await getClient();
    await expect(apiGet("/health")).resolves.toEqual({ status: "ok" });
    expect(fetch).toHaveBeenCalledWith("/api/health");
  });

  it("übernimmt die verschachtelte Backend-Meldung", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: "Der Name fehlt.", field: "name" } }),
    }));
    const { apiGet } = await getClient();
    await expect(apiGet("/customers")).rejects.toThrow("Der Name fehlt.");
  });

  it("zeigt bei einer ungültigen Fehlerantwort den HTTP-Status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => { throw new SyntaxError("Kein JSON"); },
    }));
    const { apiGet } = await getClient();
    await expect(apiGet("/health")).rejects.toThrow("API-Fehler: 502");
  });

  it("übersetzt einen Netzwerkfehler in eine deutsche Meldung", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { apiGet } = await getClient();
    await expect(apiGet("/health")).rejects.toThrow(
      "Die API ist nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.",
    );
  });

  it("meldet eine erfolgreiche Antwort ohne gültiges JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => { throw new SyntaxError("Kein JSON"); },
    }));
    const { apiGet } = await getClient();
    await expect(apiGet("/health")).rejects.toThrow("API-Antwort ist kein gültiges JSON.");
  });
});

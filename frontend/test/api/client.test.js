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
    expect(fetch).toHaveBeenCalledWith("/api/health", {
      method: "GET",
      credentials: "same-origin",
    });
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

  it("gibt Status und Feld der Fehlerantwort weiter", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ error: { message: "Der Name fehlt.", field: "name" } }),
    }));
    const { apiGet } = await getClient();
    const { ApiError } = await import("../../src/api/ApiError.js");
    const error = await apiGet("/customers").catch((caught) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.field).toBe("name");
  });

  it("lässt das Feld weg, wenn die Fehlerantwort keines nennt", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: "Benutzername oder Passwort falsch" } }),
    }));
    const { apiGet } = await getClient();
    const error = await apiGet("/auth/me").catch((caught) => caught);
    expect(error.status).toBe(401);
    expect(error.field).toBeUndefined();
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

  it("sendet bei POST den Inhalt als JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ id: 1, username: "anna.muster" }),
    }));
    const { apiPost } = await getClient();
    await apiPost("/auth/register", { username: "anna.muster", password: "kaffeetasseblau" });
    expect(fetch).toHaveBeenCalledWith("/api/auth/register", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "anna.muster", password: "kaffeetasseblau" }),
    });
  });

  it("sendet bei POST ohne Inhalt keinen Body", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 204 }));
    const { apiPost } = await getClient();
    await apiPost("/auth/logout");
    expect(fetch).toHaveBeenCalledWith("/api/auth/logout", {
      method: "POST",
      credentials: "same-origin",
    });
  });

  it("liefert bei 204 null statt JSON zu lesen", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      json: async () => { throw new SyntaxError("Kein Inhalt"); },
    }));
    const { apiPost } = await getClient();
    await expect(apiPost("/auth/logout")).resolves.toBeNull();
  });
});
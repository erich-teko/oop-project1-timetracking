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

  it("US-20: gibt die Zusatzangaben der Fehlerantwort weiter", async () => {
    const details = { corrections: [{ description: "08:00–09:30 wird auf 08:00–09:00 gekürzt" }], fingerprint: "abc" };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: { message: "Bitte die Korrekturen bestätigen.", details } }),
    }));
    const { apiPost } = await getClient();
    const error = await apiPost("/time-entries", {}).catch((caught) => caught);
    expect(error.details).toEqual(details);
  });

  it("zeigt bei einer ungültigen Fehlerantwort den HTTP-Status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => { throw new SyntaxError("Kein JSON"); },
    }));
    const { apiGet } = await getClient();
    const error = await apiGet("/health").catch((caught) => caught);
    expect(error.message).toBe("API-Fehler: 500");
    expect(error.isUnreachable).toBe(false);
  });

  it.each([502, 504])("meldet bei Status %i des Proxys, dass die API nicht erreichbar ist", async (status) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status,
      json: async () => { throw new SyntaxError("Kein JSON"); },
    }));
    const { apiGet } = await getClient();
    const error = await apiGet("/health").catch((caught) => caught);
    expect(error.message).toBe(
      "Die API ist nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.",
    );
    expect(error.status).toBe(status);
    expect(error.isUnreachable).toBe(true);
  });

  it("übersetzt einen Netzwerkfehler in eine deutsche Meldung", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { apiGet } = await getClient();
    const error = await apiGet("/health").catch((caught) => caught);
    expect(error.message).toBe(
      "Die API ist nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.",
    );
    expect(error.isUnreachable).toBe(true);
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

  it("sendet bei PUT den Inhalt als JSON (US-07)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: 4, city: "Zug" }),
    }));
    const { apiPut } = await getClient();
    await expect(apiPut("/customers/4", { city: "Zug" })).resolves.toEqual({ id: 4, city: "Zug" });
    expect(fetch).toHaveBeenCalledWith("/api/customers/4", {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city: "Zug" }),
    });
  });

  it("sendet DELETE ohne Body und liefert bei 204 null (US-09)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 204 }));
    const { apiDelete } = await getClient();
    await expect(apiDelete("/customers/4")).resolves.toBeNull();
    expect(fetch).toHaveBeenCalledWith("/api/customers/4", {
      method: "DELETE",
      credentials: "same-origin",
    });
  });

  it("gibt bei DELETE die Fehlerantwort weiter", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ error: { message: "Kunde hat noch Projekte und kann nicht gelöscht werden" } }),
    }));
    const { apiDelete } = await getClient();
    const error = await apiDelete("/customers/4").catch((caught) => caught);
    expect(error.status).toBe(409);
    expect(error.message).toBe("Kunde hat noch Projekte und kann nicht gelöscht werden");
  });
});

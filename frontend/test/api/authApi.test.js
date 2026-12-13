import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function getAuthApi() {
  vi.stubEnv("VITE_API_BASE_URL", "/api");
  return import("../../src/api/authApi.js");
}

function respondWith({ ok, status, body }) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => body,
  }));
}

function sentRequest() {
  const [url, options] = fetch.mock.calls[0];
  return { url, method: options.method, body: options.body };
}

describe("authApi", () => {
  it("AK-01.1: registriert mit Benutzername und Passwort", async () => {
    respondWith({ ok: true, status: 201, body: { id: 1, username: "anna.muster" } });
    const { register } = await getAuthApi();

    const user = await register({ username: "anna.muster", password: "kaffeetasseblau" });

    expect(user).toEqual({ id: 1, username: "anna.muster" });
    expect(sentRequest()).toEqual({
      url: "/api/auth/register",
      method: "POST",
      body: JSON.stringify({ username: "anna.muster", password: "kaffeetasseblau" }),
    });
  });

  it("AK-01.2: gibt die Meldung bei vergebenem Benutzernamen weiter", async () => {
    respondWith({
      ok: false,
      status: 409,
      body: { error: { message: "Benutzername bereits vergeben", field: "username" } },
    });
    const { register } = await getAuthApi();

    const error = await register({ username: "Anna.Muster", password: "kaffeetasseblau" })
      .catch((caught) => caught);

    expect(error.message).toBe("Benutzername bereits vergeben");
    expect(error.field).toBe("username");
  });

  it("AK-02.1: meldet mit Benutzername und Passwort an", async () => {
    respondWith({ ok: true, status: 200, body: { id: 1, username: "anna.muster" } });
    const { login } = await getAuthApi();

    const user = await login({ username: "anna.muster", password: "kaffeetasseblau" });

    expect(user).toEqual({ id: 1, username: "anna.muster" });
    expect(sentRequest().url).toBe("/api/auth/login");
  });

  it("AK-02.2: gibt die Meldung bei falschem Passwort weiter", async () => {
    respondWith({
      ok: false,
      status: 401,
      body: { error: { message: "Benutzername oder Passwort falsch" } },
    });
    const { login } = await getAuthApi();

    await expect(login({ username: "anna.muster", password: "falschespasswort" }))
      .rejects.toThrow("Benutzername oder Passwort falsch");
  });

  it("AK-03.1: meldet über POST /auth/logout ab", async () => {
    respondWith({ ok: true, status: 204 });
    const { logout } = await getAuthApi();

    await logout();

    expect(sentRequest()).toEqual({ url: "/api/auth/logout", method: "POST", body: undefined });
  });

  it("liefert den angemeldeten Benutzer", async () => {
    respondWith({ ok: true, status: 200, body: { id: 1 } });
    const { fetchCurrentUser } = await getAuthApi();

    await expect(fetchCurrentUser()).resolves.toEqual({ id: 1 });
  });

  it("AK-03.2: liefert null, wenn niemand angemeldet ist", async () => {
    respondWith({ ok: false, status: 401, body: { error: { message: "Bitte zuerst anmelden." } } });
    const { fetchCurrentUser } = await getAuthApi();

    await expect(fetchCurrentUser()).resolves.toBeNull();
  });

  it("wirft andere Fehler bei der Sitzungsprüfung weiter", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    const { fetchCurrentUser } = await getAuthApi();

    await expect(fetchCurrentUser()).rejects.toThrow("Die API ist nicht erreichbar.");
  });
});
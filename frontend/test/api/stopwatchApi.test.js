import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function getStopwatchApi() {
  vi.stubEnv("VITE_API_BASE_URL", "/api");
  return import("../../src/api/stopwatchApi.js");
}

function respondWith({ ok, status, body }) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok, status, json: async () => body }));
}

function sentRequest() {
  const [url, { method, body }] = fetch.mock.calls[0];
  return { url, method, body };
}

/** Antwort des Backends für AK-14.1. */
const RUNNING = Object.freeze({
  id: 5, projectId: 1, projectName: "Website", description: "Analyse", startDate: "2026-11-23", startTime: "08:00",
});

describe("stopwatchApi (#61)", () => {
  it("US-15: lädt die laufende Zeit", async () => {
    respondWith({ ok: true, status: 200, body: { running: RUNNING } });
    const { getRunningEntry } = await getStopwatchApi();

    await expect(getRunningEntry()).resolves.toEqual(RUNNING);
    expect(sentRequest()).toEqual({ url: "/api/time-entries/running", method: "GET", body: undefined });
  });

  it("AK-15.3: liefert null, wenn keine Zeit läuft", async () => {
    respondWith({ ok: true, status: 200, body: { running: null } });
    const { getRunningEntry } = await getStopwatchApi();

    await expect(getRunningEntry()).resolves.toBeNull();
  });

  it("AK-14.1: startet eine Zeit mit Projekt und Beschreibung", async () => {
    const started = { running: RUNNING, message: "Website gestartet", stoppedEntry: null };
    respondWith({ ok: true, status: 201, body: started });
    const { startTimeEntry } = await getStopwatchApi();

    await expect(startTimeEntry({ projectId: 1, description: "Analyse" })).resolves.toEqual(started);
    expect(sentRequest()).toEqual({
      url: "/api/time-entries/start", method: "POST", body: '{"projectId":1,"description":"Analyse"}',
    });
  });

  it("AK-14.4: gibt Meldung und Feld einer fehlenden Beschreibung weiter", async () => {
    respondWith({
      ok: false, status: 400, body: { error: { message: "Beschreibung: 1 bis 200 Zeichen", field: "description" } },
    });
    const { startTimeEntry } = await getStopwatchApi();

    await expect(startTimeEntry({ projectId: 1, description: "" })).rejects.toMatchObject({
      status: 400, field: "description", message: "Beschreibung: 1 bis 200 Zeichen",
    });
  });

  it("AK-15.1: stoppt die laufende Zeit ohne weitere Angaben", async () => {
    const stopped = {
      message: "Website gestoppt", stoppedEntry: { id: 5, endDate: "2026-11-23", endTime: "09:30" },
    };
    respondWith({ ok: true, status: 200, body: stopped });
    const { stopTimeEntry } = await getStopwatchApi();

    await expect(stopTimeEntry()).resolves.toEqual(stopped);
    expect(sentRequest()).toEqual({ url: "/api/time-entries/stop", method: "POST", body: undefined });
  });
});

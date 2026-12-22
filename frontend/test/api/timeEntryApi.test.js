import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function getTimeEntryApi() {
  vi.stubEnv("VITE_API_BASE_URL", "/api");
  return import("../../src/api/timeEntryApi.js");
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
  return { url, method: options.method };
}

/** Antwort des Backends für AK-23.2. */
const DAY_LIST = Object.freeze({
  date: "2026-11-23",
  previousDate: "2026-11-22",
  nextDate: "2026-11-24",
  totalMinutes: 225,
  entries: [
    {
      id: 1, projectId: 1, startDate: "2026-11-23", startTime: "08:00", endDate: "2026-11-23", endTime: "09:30", isRunning: false,
      dayMinutes: 90, durationMinutes: 90, customerName: "Muster AG", projectName: "Website", description: "Analyse",
    },
  ],
});

describe("timeEntryApi (#75)", () => {
  it("AK-23.1: lädt die Tagesliste eines Tages", async () => {
    respondWith({ ok: true, status: 200, body: DAY_LIST });
    const { getDayList } = await getTimeEntryApi();

    await expect(getDayList("2026-11-23")).resolves.toEqual(DAY_LIST);
    expect(sentRequest()).toEqual({ url: "/api/time-entries/day?date=2026-11-23", method: "GET" });
  });

  it("US-23: lädt ohne Datum die Tagesliste von heute", async () => {
    respondWith({ ok: true, status: 200, body: DAY_LIST });
    const { getDayList } = await getTimeEntryApi();

    await getDayList();

    expect(sentRequest()).toEqual({ url: "/api/time-entries/day", method: "GET" });
  });

  it("NFR-03: gibt Meldung und Feld eines ungültigen Datums weiter", async () => {
    respondWith({
      ok: false, status: 400, body: { error: { message: "Bitte ein gültiges Datum angeben.", field: "date" } },
    });
    const { getDayList } = await getTimeEntryApi();
    const { ApiError } = await import("../../src/api/ApiError.js");

    const error = await getDayList("2026-02-30").catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, field: "date", message: "Bitte ein gültiges Datum angeben." });
  });

  it("AK-19.1: liefert den Hinweis auf die offene Zeit", async () => {
    respondWith({ ok: true, status: 200, body: { reminder: { id: 7, date: "2026-11-22", startTime: "17:00" } } });
    const { getOpenReminder } = await getTimeEntryApi();

    await expect(getOpenReminder()).resolves.toEqual({ id: 7, date: "2026-11-22", startTime: "17:00" });
    expect(sentRequest()).toEqual({ url: "/api/time-entries/open-reminder", method: "GET" });
  });

  it("AK-19.3: liefert null, wenn keine offene Zeit vom Vortag besteht", async () => {
    respondWith({ ok: true, status: 200, body: { reminder: null } });
    const { getOpenReminder } = await getTimeEntryApi();

    await expect(getOpenReminder()).resolves.toBeNull();
  });
});

describe("timeEntryApi: erfassen, bearbeiten, löschen (#63)", () => {
  const VALUES = Object.freeze({
    projectId: 1, description: "Analyse",
    startDate: "2026-11-23", startTime: "13:00", endDate: "2026-11-23", endTime: "15:15",
  });

  function sentBody() {
    return JSON.parse(fetch.mock.calls[0][1].body);
  }

  it("AK-16.1: erfasst eine Zeit mit lokalen Werten und ohne Bestätigung", async () => {
    const saved = { entry: { id: 5, ...VALUES }, corrections: [] };
    respondWith({ ok: true, status: 201, body: saved });
    const { createTimeEntry } = await getTimeEntryApi();

    await expect(createTimeEntry(VALUES)).resolves.toEqual(saved);
    expect(sentRequest()).toEqual({ url: "/api/time-entries", method: "POST" });
    expect(sentBody()).toEqual(VALUES);
  });

  it("AK-17.1: ändert eine Zeit über ihre ID", async () => {
    respondWith({ ok: true, status: 200, body: { entry: { id: 5, ...VALUES }, corrections: [] } });
    const { updateTimeEntry } = await getTimeEntryApi();

    await updateTimeEntry(5, VALUES);

    expect(sentRequest()).toEqual({ url: "/api/time-entries/5", method: "PUT" });
    expect(sentBody()).toEqual(VALUES);
  });

  it("AK-21.1: sendet beim Übernehmen den Fingerabdruck des Vorschlags mit", async () => {
    respondWith({ ok: true, status: 201, body: { entry: { id: 5, ...VALUES }, corrections: [] } });
    const { createTimeEntry } = await getTimeEntryApi();

    await createTimeEntry(VALUES, "abc");

    expect(sentBody()).toEqual({ ...VALUES, confirmedFingerprint: "abc" });
  });

  it("AK-18.1: löscht eine Zeit über ihre ID", async () => {
    respondWith({ ok: true, status: 204 });
    const { deleteTimeEntry } = await getTimeEntryApi();

    await expect(deleteTimeEntry(5)).resolves.toBeUndefined();
    expect(sentRequest()).toEqual({ url: "/api/time-entries/5", method: "DELETE" });
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HOSTING_REPORT } from "../support/projectReportFixture.js";
import { WEEK_OF_NOV_23 } from "../support/weekReportFixture.js";

beforeEach(() => {
  vi.stubEnv("VITE_API_BASE_URL", "/api");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

function respondWith({ ok, status, body }) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok, status, json: async () => body }));
}

function sentRequest() {
  const [url, options] = fetch.mock.calls[0];
  return { url, method: options.method };
}

describe("reportApi (#76, #77)", () => {
  it("AK-24.1: lädt die Woche zu einem Tag", async () => {
    respondWith({ ok: true, status: 200, body: WEEK_OF_NOV_23 });
    const { getWeekReport } = await import("../../src/api/reportApi.js");

    await expect(getWeekReport("2026-11-23")).resolves.toEqual(WEEK_OF_NOV_23);
    expect(sentRequest()).toEqual({ url: "/api/reports/week?date=2026-11-23", method: "GET" });
  });

  it("A-23: lädt ohne Datum die aktuelle Woche", async () => {
    respondWith({ ok: true, status: 200, body: WEEK_OF_NOV_23 });
    const { getWeekReport } = await import("../../src/api/reportApi.js");

    await getWeekReport();

    expect(sentRequest()).toEqual({ url: "/api/reports/week", method: "GET" });
  });

  it("NFR-03: gibt Meldung und Feld eines ungültigen Datums weiter", async () => {
    respondWith({
      ok: false, status: 400, body: { error: { message: "Bitte ein gültiges Datum angeben.", field: "date" } },
    });
    const { getWeekReport } = await import("../../src/api/reportApi.js");

    await expect(getWeekReport("2026-02-30")).rejects.toMatchObject({
      status: 400, field: "date", message: "Bitte ein gültiges Datum angeben.",
    });
  });

  it("AK-25.1: lädt die Auswertung eines Projekts für einen Zeitraum", async () => {
    respondWith({ ok: true, status: 200, body: HOSTING_REPORT });
    const { getProjectReport } = await import("../../src/api/reportApi.js");

    const report = await getProjectReport({ projectId: "2", from: "2026-11-01", to: "2026-11-23" });

    expect(report).toEqual(HOSTING_REPORT);
    expect(sentRequest()).toEqual({
      url: "/api/reports/project?projectId=2&from=2026-11-01&to=2026-11-23", method: "GET",
    });
  });

  it("AK-25.3 / NFR-03: gibt Meldung und Feld eines falschen Zeitraums weiter", async () => {
    respondWith({
      ok: false, status: 400, body: { error: { message: "Bis-Datum muss nach dem Von-Datum liegen", field: "to" } },
    });
    const { getProjectReport } = await import("../../src/api/reportApi.js");

    await expect(getProjectReport({ projectId: "2", from: "2026-11-30", to: "2026-11-01" })).rejects.toMatchObject({
      status: 400, field: "to", message: "Bis-Datum muss nach dem Von-Datum liegen",
    });
  });
});

import { describe, expect, it } from "vitest";
import {
  currentEntry,
  dateTimeError,
  emptyTimeEntryValues,
  incompleteFieldNames,
  knownEnd,
  projectOptions,
  timeEntryValuesForApi,
  validateTimeEntry,
  valuesAfterStop,
  valuesFromTimeEntry,
  withoutErrorsOf,
} from "../../src/lib/timeEntryFormRules.js";

/** Formularwerte für AK-16.1. */
const VALUES = Object.freeze({
  projectId: "1", description: "Analyse",
  startDate: "2026-11-23", startTime: "13:00", endDate: "2026-11-23", endTime: "15:15",
});

describe("timeEntryFormRules (#63)", () => {
  it("US-16: belegt Beginn und Ende mit dem angezeigten Tag vor", () => {
    expect(emptyTimeEntryValues("2026-11-23")).toEqual({
      projectId: "", description: "", startDate: "2026-11-23", startTime: "", endDate: "2026-11-23", endTime: "",
    });
  });

  it("US-17 / FR-24: übernimmt einen Eintrag über Mitternacht mit beiden Daten", () => {
    const entry = {
      id: 4, projectId: 2, description: "Datenbank migriert",
      startDate: "2026-11-23", startTime: "22:00", endDate: "2026-11-24", endTime: "02:00", isRunning: false,
    };

    const expected = {
      projectId: "2", description: "Datenbank migriert",
      startDate: "2026-11-23", startTime: "22:00", endDate: "2026-11-24", endTime: "02:00",
    };
    expect(valuesFromTimeEntry(entry, "2026-11-23")).toEqual(expected);
    // AK-23.3: Auch aus der Liste des zweiten Tages bleibt der Beginn am ersten Tag.
    expect(valuesFromTimeEntry(entry, "2026-11-24")).toEqual(expected);
  });

  it("US-17: schlägt für das Ende einer laufenden Zeit nur das Datum vor", () => {
    const entry = { id: 9, projectId: 1, description: "Analyse", startDate: "2026-11-23", startTime: "08:00", endDate: null, endTime: null, isRunning: true };

    expect(valuesFromTimeEntry(entry, "2026-11-23")).toMatchObject({ endDate: "2026-11-23", endTime: "" });
  });

  it("NFR-02: meldet alle leeren Pflichtfelder auf einmal", () => {
    const errors = validateTimeEntry({ ...emptyTimeEntryValues("2026-11-23"), description: "  " });

    expect(errors).toEqual({
      projectId: "Bitte ein Projekt auswählen.",
      description: "Bitte eine Beschreibung eingeben.",
      start: "Bitte Datum und Uhrzeit des Beginns angeben.",
    });
  });

  it("FR-23: überlässt die Reihenfolge von Beginn und Ende dem Backend", () => {
    expect(validateTimeEntry({ ...VALUES, endTime: "12:00" })).toEqual({});
  });

  it("AK-16.1 / ADR-05: sendet lokale Werte und die Projekt-ID als Zahl", () => {
    expect(timeEntryValuesForApi(VALUES)).toEqual({
      projectId: 1, description: "Analyse",
      startDate: "2026-11-23", startTime: "13:00", endDate: "2026-11-23", endTime: "15:15",
    });
  });

  it.each([
    ["die Uhrzeit", { endTime: "" }],
    ["Datum und Uhrzeit", { endDate: "", endTime: "" }],
  ])("A-21: fehlt beim Ende %s, ist die Zeit offen", (_, end) => {
    const values = { ...VALUES, ...end };

    expect(validateTimeEntry(values)).toEqual({});
    expect(timeEntryValuesForApi(values)).toMatchObject({ endDate: null, endTime: null });
  });

  it("A-21: meldet eine Uhrzeit ohne Datum beim Ende und behält die Uhrzeit", () => {
    const values = { ...VALUES, endDate: "" };

    expect(validateTimeEntry(values)).toEqual({ end: "Bitte auch das Datum des Endes angeben." });
    expect(timeEntryValuesForApi(values)).toMatchObject({ endDate: "", endTime: "15:15" });
  });

  it.each(["endDate", "endTime"])("A-21: meldet eine halb getippte Eingabe in %s, statt die Zeit offen zu lassen", (field) => {
    const errors = validateTimeEntry({ ...VALUES, endTime: "" }, [field]);

    expect(errors).toEqual({ end: "Bitte Datum und Uhrzeit des Endes vollständig angeben oder die Uhrzeit ganz leeren." });
  });

  it("A-21: erkennt halb getippte Eingaben an der Meldung des Browsers", () => {
    const inputs = [
      { name: "endDate", validity: { badInput: false } },
      { name: "endTime", validity: { badInput: true } },
      { name: "", validity: { badInput: false } },
    ];

    expect(incompleteFieldNames(inputs)).toEqual(["endTime"]);
  });

  it.each(["end", "endDate", "endTime"])("NFR-03: zeigt die Meldung zum Feld %s beim Ende", (field) => {
    expect(dateTimeError({ [field]: "Meldung" }, "end")).toBe("Meldung");
    expect(dateTimeError({ [field]: "Meldung" }, "start")).toBeUndefined();
  });

  it("NFR-03: eine Eingabe entfernt nur die Meldungen zu ihrem Feld", () => {
    const errors = { end: "A", endDate: "B", start: "C", description: "D" };

    expect(withoutErrorsOf(errors, "endTime")).toEqual({ start: "C", description: "D" });
    expect(withoutErrorsOf(errors, "description")).toEqual({ end: "A", endDate: "B", start: "C" });
  });

  it("FR-16: bietet nur aktive Projekte an, mit dem Kunden dahinter", () => {
    const projects = [
      { id: 1, name: "Website", customerId: 7, status: "ACTIVE" },
      { id: 2, name: "Archiv", customerId: 7, status: "CLOSED" },
    ];

    expect(projectOptions(projects, [{ id: 7, displayName: "Muster AG" }])).toEqual([
      { value: 1, label: "Website (Muster AG)" },
    ]);
  });
});

describe("Zeit im offenen Formular stoppen (#61, US-15, US-17, A-26)", () => {
  const RUNNING = Object.freeze({
    id: 9, projectId: 1, description: "Analyse",
    startDate: "2026-11-23", startTime: "08:00", endDate: null, endTime: null, isRunning: true,
  });
  const STOPPED = Object.freeze({ ...RUNNING, endDate: "2026-11-23", endTime: "09:30", isRunning: false });
  const STOP_RESPONSE = Object.freeze({ id: 9, endDate: "2026-11-23", endTime: "09:30" });
  const END = Object.freeze({ endDate: "2026-11-23", endTime: "09:30" });
  const OPENED = Object.freeze(valuesFromTimeEntry(RUNNING, "2026-11-23"));
  const dayListWith = (...entries) => ({ date: "2026-11-23", entries });

  it("AK-15.1: Gegeben das Formular der laufenden Zeit ist offen, wenn ich stoppe und speichere, dann bleibt sie gestoppt", () => {
    const opened = { ...OPENED, description: "Analyse geändert" };

    const values = valuesAfterStop(opened, knownEnd(currentEntry(RUNNING, dayListWith(STOPPED)), STOP_RESPONSE));

    expect(timeEntryValuesForApi(values)).toEqual({
      projectId: 1, description: "Analyse geändert",
      startDate: "2026-11-23", startTime: "08:00", ...END,
    });
  });

  it("A-26: Gegeben die Tagesliste lädt nach dem Stoppen nicht, dann kommt das Ende aus der Antwort der Stoppuhr", () => {
    const staleList = dayListWith(RUNNING);

    expect(knownEnd(currentEntry(RUNNING, staleList), STOP_RESPONSE)).toEqual(END);
  });

  it("A-26 / FR-24: Gegeben eine Zeit läuft seit 23:00, wenn ich um 00:00:30 stoppe, dann übernimmt das Formular das Ende am Folgetag", () => {
    const running = { ...RUNNING, startTime: "23:00" };
    // Um Mitternacht wechselt "heute". Die neue Liste enthält die Zeit nicht mehr.
    const entry = currentEntry(running, { date: "2026-11-24", entries: [] });
    const end = knownEnd(entry, { id: 9, endDate: "2026-11-24", endTime: "00:00" });

    expect(timeEntryValuesForApi(valuesAfterStop(valuesFromTimeEntry(running, "2026-11-23"), end)))
      .toMatchObject({ startTime: "23:00", endDate: "2026-11-24", endTime: "00:00" });
  });

  it("A-26: übernimmt das Ende auch aus der Tagesliste, zum Beispiel nach dem Stoppen in einem anderen Tab", () => {
    expect(knownEnd(currentEntry(RUNNING, dayListWith(STOPPED)), null)).toEqual(END);
  });

  it("A-26: kennt kein Ende, solange die Zeit läuft, beim Erfassen und wenn eine andere Zeit gestoppt ist", () => {
    expect(knownEnd(RUNNING, null)).toBeNull();
    expect(knownEnd(undefined, STOP_RESPONSE)).toBeNull();
    expect(knownEnd(RUNNING, { ...STOP_RESPONSE, id: 4 })).toBeNull();
  });

  it("US-17: behält eine selbst eingegebene Uhrzeit", () => {
    const entered = { ...OPENED, endTime: "09:15" };

    expect(valuesAfterStop(entered, END)).toBe(entered);
  });

  it("A-26: sendet mit, dass das Formular die Zeit für laufend hält", () => {
    expect(timeEntryValuesForApi(OPENED, true)).toMatchObject({ endDate: null, endTime: null, expectsRunning: true });
  });

  it("A-21: sendet beim bewussten Öffnen einer gestoppten Zeit kein expectsRunning", () => {
    const reopened = { ...valuesFromTimeEntry(STOPPED, "2026-11-23"), endTime: "" };

    expect(timeEntryValuesForApi(reopened, false)).toEqual({
      projectId: 1, description: "Analyse", startDate: "2026-11-23", startTime: "08:00", endDate: null, endTime: null,
    });
  });

  it("behält den bisherigen Stand ohne Liste, ohne Eintrag in der Liste und beim Erfassen", () => {
    expect(currentEntry(RUNNING, undefined)).toBe(RUNNING);
    expect(currentEntry(RUNNING, dayListWith())).toBe(RUNNING);
    expect(currentEntry(undefined, dayListWith(STOPPED))).toBeUndefined();
  });
});

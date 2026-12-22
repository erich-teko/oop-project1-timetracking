import { describe, expect, it } from "vitest";
import {
  dateTimeError,
  emptyTimeEntryValues,
  incompleteFieldNames,
  projectOptions,
  timeEntryValuesForApi,
  validateTimeEntry,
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

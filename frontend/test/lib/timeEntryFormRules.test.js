import { describe, expect, it } from "vitest";
import {
  dateTimeError,
  emptyTimeEntryValues,
  projectOptions,
  timeEntryValuesForApi,
  validateTimeEntry,
  valuesFromTimeEntry,
  withoutErrorsOf,
} from "../../src/lib/timeEntryFormRules.js";

const REQUIRED_END = Object.freeze({ endIsOptional: false });
const OPTIONAL_END = Object.freeze({ endIsOptional: true });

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
      startTime: "22:00", endDate: "2026-11-24", endTime: "02:00", isRunning: false,
    };

    expect(valuesFromTimeEntry(entry, "2026-11-23")).toEqual({
      projectId: "2", description: "Datenbank migriert",
      startDate: "2026-11-23", startTime: "22:00", endDate: "2026-11-24", endTime: "02:00",
    });
  });

  it("US-17: lässt das Ende einer laufenden Zeit leer", () => {
    const entry = { id: 9, projectId: 1, description: "Analyse", startTime: "08:00", endDate: null, endTime: null, isRunning: true };

    expect(valuesFromTimeEntry(entry, "2026-11-23")).toMatchObject({ endDate: "", endTime: "" });
  });

  it("NFR-02: meldet alle leeren Pflichtfelder auf einmal", () => {
    const errors = validateTimeEntry({ ...emptyTimeEntryValues("2026-11-23"), description: "  " }, REQUIRED_END);

    expect(errors).toEqual({
      projectId: "Bitte ein Projekt auswählen.",
      description: "Bitte eine Beschreibung eingeben.",
      start: "Bitte Datum und Uhrzeit des Beginns angeben.",
      end: "Bitte Datum und Uhrzeit des Endes angeben.",
    });
  });

  it("FR-23: überlässt die Reihenfolge von Beginn und Ende dem Backend", () => {
    expect(validateTimeEntry({ ...VALUES, endTime: "12:00" }, REQUIRED_END)).toEqual({});
  });

  it("US-17: eine laufende Zeit darf ohne Ende bleiben, aber nicht mit halbem Ende", () => {
    expect(validateTimeEntry({ ...VALUES, endDate: "", endTime: "" }, OPTIONAL_END)).toEqual({});
    expect(validateTimeEntry({ ...VALUES, endTime: "" }, OPTIONAL_END)).toHaveProperty("end");
    expect(validateTimeEntry({ ...VALUES, endDate: "" }, OPTIONAL_END)).toHaveProperty("end");
  });

  it("AK-16.1 / ADR-05: sendet lokale Werte und die Projekt-ID als Zahl", () => {
    expect(timeEntryValuesForApi(VALUES)).toEqual({ ...VALUES, projectId: 1 });
  });

  it("US-17: sendet ein leeres Ende als null", () => {
    expect(timeEntryValuesForApi({ ...VALUES, endDate: "", endTime: "" })).toMatchObject({ endDate: null, endTime: null });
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

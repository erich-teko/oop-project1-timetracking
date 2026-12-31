import { describe, expect, it } from "vitest";
import {
  emptyStopwatchValues,
  selectableProjectId,
  stopwatchValuesForApi,
  validateStopwatch,
} from "../../src/lib/stopwatchFormRules.js";

describe("stopwatchFormRules (#61)", () => {
  it("AK-14.1: hat bei Projekt und Beschreibung keine Fehler", () => {
    expect(validateStopwatch({ projectId: "1", description: "Analyse" })).toEqual({});
  });

  it.each(["", "   "])('AK-14.4: markiert die Beschreibung "%s" als Fehler', (description) => {
    expect(validateStopwatch({ projectId: "1", description })).toEqual({
      description: "Bitte eine Beschreibung eingeben.",
    });
  });

  it("US-14 / NFR-02: meldet beide leeren Pflichtfelder zusammen", () => {
    expect(validateStopwatch(emptyStopwatchValues())).toEqual({
      projectId: "Bitte ein Projekt auswählen.",
      description: "Bitte eine Beschreibung eingeben.",
    });
  });

  it("AK-12.3: verwirft ein gewähltes Projekt, das nicht mehr zur Auswahl steht", () => {
    const options = [{ value: 2, label: "Hosting (Muster AG)" }];

    expect(selectableProjectId("2", options)).toBe("2");
    expect(selectableProjectId("1", options)).toBe("");
    expect(selectableProjectId("", options)).toBe("");
  });

  it("US-14: sendet die ID des Projekts als Zahl", () => {
    expect(stopwatchValuesForApi({ projectId: "5", description: "Analyse" })).toEqual({
      projectId: 5, description: "Analyse",
    });
  });
});

import { describe, expect, it } from "vitest";
import {
  emptyProjectReportValues,
  periodErrorFrom,
  reportProjectOptions,
  validateProjectReport,
  withoutErrorsOf,
} from "../../src/lib/projectReportFormRules.js";

const PROJECT_REQUIRED = "Bitte ein Projekt auswählen.";
const PERIOD_REQUIRED = "Bitte einen Zeitraum auswählen.";
const WRONG_ORDER = "Bis-Datum muss nach dem Von-Datum liegen";
const NOVEMBER = Object.freeze({ projectId: "2", from: "2026-11-01", to: "2026-11-30" });

describe("projectReportFormRules (#77)", () => {
  it("AK-25.1: nimmt ein Projekt mit einem Zeitraum an", () => {
    expect(validateProjectReport(NOVEMBER)).toEqual({});
  });

  it("A-25: nimmt zweimal denselben Tag an", () => {
    expect(validateProjectReport({ ...NOVEMBER, from: "2026-11-23", to: "2026-11-23" })).toEqual({});
  });

  it("NFR-02 / NFR-03: meldet zu Beginn alle leeren Felder auf einmal", () => {
    expect(validateProjectReport(emptyProjectReportValues())).toEqual({
      projectId: PROJECT_REQUIRED, from: PERIOD_REQUIRED,
    });
  });

  it.each(["from", "to"])("AK-25.3 / NFR-03: zeigt die Meldung der API zum Feld %s beim Zeitraum", (fieldName) => {
    expect(periodErrorFrom({ [fieldName]: WRONG_ORDER })).toBe(WRONG_ORDER);
  });

  it("NFR-03: zeigt ohne Fehler keine Meldung beim Zeitraum", () => {
    expect(periodErrorFrom({ projectId: PROJECT_REQUIRED })).toBeUndefined();
  });

  it("NFR-03: entfernt nach einer Eingabe nur die Meldungen zu den geänderten Feldern", () => {
    const errors = { projectId: PROJECT_REQUIRED, from: PERIOD_REQUIRED, to: WRONG_ORDER };

    expect(withoutErrorsOf(errors, ["from", "to"])).toEqual({ projectId: PROJECT_REQUIRED });
    expect(withoutErrorsOf(errors, ["projectId"])).toEqual({ from: PERIOD_REQUIRED, to: WRONG_ORDER });
  });

  it("A-25: bietet auch abgeschlossene Projekte an und kennzeichnet sie", () => {
    const projects = [
      { id: 1, name: "Website", customerId: 1, status: "ACTIVE" },
      { id: 2, name: "Hosting", customerId: 2, status: "CLOSED" },
    ];
    const customers = [{ id: 1, displayName: "Muster AG" }, { id: 2, displayName: "Meier Hans" }];

    expect(reportProjectOptions(projects, customers)).toEqual([
      { value: 1, label: "Website (Muster AG)" },
      { value: 2, label: "Hosting (Meier Hans), abgeschlossen" },
    ]);
  });
});

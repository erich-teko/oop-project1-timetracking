import { describe, expect, it } from "vitest";
import { emptyProjectValues, validateProject } from "../../src/lib/projectFormRules.js";

describe("validateProject", () => {
  it("AK-10.2 / AK-10.3 / AK-10.4 / AK-10.6 / AK-10.7: ordnet Validierungsfehler den Feldern zu", () => {
    const errors = validateProject({
      customerId: "",
      name: "x".repeat(81),
      description: "x".repeat(2001),
      targetHours: "12.5",
    });

    expect(errors).toEqual({
      customerId: "Bitte einen Kunden auswählen.",
      name: "Name: 1 bis 80 Zeichen",
      description: "Auftragsbeschreibung: höchstens 2000 Zeichen",
      targetHours: "Zielstunden: ganze Zahl von 1 bis 9999",
    });
  });

  it("AK-10.5: akzeptiert eine leere Beschreibung bei gültigen Pflichtfeldern", () => {
    const values = { ...emptyProjectValues(), customerId: "1", name: "Website", targetHours: "40" };

    expect(validateProject(values)).toEqual({});
  });

  it("AK-11.3: ignoriert die Kundenauswahl bei der Projektbearbeitung", () => {
    const values = { ...emptyProjectValues(), name: "Website", targetHours: "40" };

    expect(validateProject(values, true)).toEqual({});
  });
});

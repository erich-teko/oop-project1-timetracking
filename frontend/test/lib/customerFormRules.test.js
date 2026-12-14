import { describe, expect, it } from "vitest";
import {
  CUSTOMER_TYPE,
  DEFAULT_COUNTRY,
  MAX_TEXT_LENGTH,
  customerFieldNames,
  emptyCustomerValues,
  missingFieldsMessage,
  validateCustomer,
  valuesFromCustomer,
  withCustomerType,
} from "../../src/lib/customerFormRules.js";

/** Eingaben aus AK-05.1. */
const MUSTER_AG = Object.freeze({
  type: "company",
  companyName: "Muster AG",
  contactPerson: "",
  uidNumber: "",
  street: "Bahnhofstrasse 1",
  zip: "6003",
  city: "Luzern",
  country: "Schweiz",
});

/** Eingaben aus AK-06.1 mit einer gültigen Adresse. */
const HANS_MEIER = Object.freeze({
  type: "private",
  firstName: "Hans",
  lastName: "Meier",
  street: "Seestrasse 5",
  zip: "6300",
  city: "Zug",
  country: "Schweiz",
});

describe("validateCustomer", () => {
  it("AK-05.1: akzeptiert Muster AG in Luzern", () => {
    expect(validateCustomer(MUSTER_AG)).toEqual({});
  });

  it("AK-05.2: markiert einen leeren Firmennamen", () => {
    expect(validateCustomer({ ...MUSTER_AG, companyName: "  " })).toEqual({
      companyName: "Bitte einen Firmennamen eingeben.",
    });
  });

  it("AK-05.3: meldet bei Schweiz die PLZ 600", () => {
    expect(validateCustomer({ ...MUSTER_AG, zip: "600" })).toEqual({ zip: "PLZ muss 4 Ziffern haben" });
  });

  it("A-11: prüft die Schweizer PLZ auch bei \" schweiz \" klein und mit Leerzeichen am Rand", () => {
    expect(validateCustomer({ ...MUSTER_AG, zip: "600", country: " schweiz " }).zip).toBe("PLZ muss 4 Ziffern haben");
  });

  it("FR-09: lässt in einem anderen Land eine PLZ mit 5 Ziffern zu", () => {
    expect(validateCustomer({ ...MUSTER_AG, zip: "10117", city: "Berlin", country: "Deutschland" })).toEqual({});
  });

  it("FR-09: meldet bei leerer PLZ das fehlende Feld, nicht die Ziffern", () => {
    expect(validateCustomer({ ...MUSTER_AG, zip: "" })).toEqual({ zip: "Bitte eine PLZ eingeben." });
  });

  it("AK-05.4: akzeptiert leere Kontaktperson und UID-Nummer", () => {
    expect(validateCustomer({ ...MUSTER_AG, contactPerson: "", uidNumber: "" })).toEqual({});
  });

  it("AK-06.1: akzeptiert Hans Meier", () => {
    expect(validateCustomer(HANS_MEIER)).toEqual({});
  });

  it("AK-06.2: markiert einen leeren Nachnamen", () => {
    expect(validateCustomer({ ...HANS_MEIER, lastName: "" })).toEqual({ lastName: "Bitte einen Nachnamen eingeben." });
  });

  it("AK-07.2: meldet alle leeren Pflichtfelder auf einmal", () => {
    const errors = validateCustomer({ ...HANS_MEIER, firstName: "", street: "", city: "", country: "" });

    expect(errors).toEqual({
      firstName: "Bitte einen Vornamen eingeben.",
      street: "Bitte eine Strasse eingeben.",
      city: "Bitte einen Ort eingeben.",
      country: "Bitte ein Land eingeben.",
    });
  });

  it("A-15: legt die Höchstlänge wie das Backend auf 100 Zeichen fest", () => {
    expect(MAX_TEXT_LENGTH).toBe(100);
  });

  it("A-15: akzeptiert genau 100 Zeichen und zählt Leerzeichen am Rand nicht", () => {
    expect(validateCustomer({ ...MUSTER_AG, companyName: ` ${"A".repeat(100)} ` })).toEqual({});
  });

  it.each(["companyName", "contactPerson", "uidNumber", "street", "city", "country"])(
    "A-14, A-15: meldet im Feld %s mehr als 100 Zeichen",
    (field) => {
      expect(validateCustomer({ ...MUSTER_AG, [field]: "A".repeat(101) })).toEqual({
        [field]: "Bitte höchstens 100 Zeichen eingeben.",
      });
    },
  );

  it("A-15: meldet bei einem Privatkunden zu lange Namen", () => {
    const errors = validateCustomer({ ...HANS_MEIER, firstName: "A".repeat(101), lastName: "B".repeat(101) });

    expect(errors).toEqual({
      firstName: "Bitte höchstens 100 Zeichen eingeben.",
      lastName: "Bitte höchstens 100 Zeichen eingeben.",
    });
  });

  it("A-15: meldet bei einer zu langen PLZ die Länge, nicht die Schweizer Regel", () => {
    expect(validateCustomer({ ...MUSTER_AG, zip: "1".repeat(101) })).toEqual({
      zip: "Bitte höchstens 100 Zeichen eingeben.",
    });
  });

  it("meldet eine fehlende Art", () => {
    expect(validateCustomer({ ...MUSTER_AG, type: "" })).toEqual({ type: "Bitte Firma oder Privatperson wählen." });
  });
});

describe("Formularwerte", () => {
  it("FR-09: belegt bei einem neuen Firmenkunden das Land mit \"Schweiz\" vor", () => {
    expect(emptyCustomerValues(CUSTOMER_TYPE.COMPANY)).toEqual({
      type: "company",
      companyName: "",
      contactPerson: "",
      uidNumber: "",
      street: "",
      zip: "",
      city: "",
      country: DEFAULT_COUNTRY,
    });
  });

  it("hat für einen Privatkunden Vor- und Nachname statt Firmenfelder", () => {
    const values = emptyCustomerValues(CUSTOMER_TYPE.PRIVATE);

    expect(Object.keys(values)).toEqual(["type", "firstName", "lastName", "street", "zip", "city", "country"]);
  });

  it("US-07: übernimmt die Werte eines bestehenden Kunden ohne id und displayName", () => {
    const customer = { id: 4, displayName: "Muster AG", projectCount: 0, ...MUSTER_AG, contactPerson: "Anna Muster" };

    expect(valuesFromCustomer(customer)).toEqual({ ...MUSTER_AG, contactPerson: "Anna Muster" });
  });

  it("US-07: macht aus einem fehlenden Feld einen leeren Text", () => {
    const customer = { ...MUSTER_AG };
    delete customer.uidNumber;

    expect(valuesFromCustomer(customer).uidNumber).toBe("");
  });

  it("behält beim Wechsel der Art die Adresse und leert die Namen", () => {
    const values = withCustomerType({ ...MUSTER_AG, country: "Deutschland" }, CUSTOMER_TYPE.PRIVATE);

    expect(values).toEqual({
      type: "private",
      firstName: "",
      lastName: "",
      street: "Bahnhofstrasse 1",
      zip: "6003",
      city: "Luzern",
      country: "Deutschland",
    });
  });

  it("NFR-03: nennt alle Felder, bei denen eine Meldung der API erscheinen kann", () => {
    expect(customerFieldNames(CUSTOMER_TYPE.COMPANY)).toEqual([
      "type",
      "companyName",
      "contactPerson",
      "uidNumber",
      "street",
      "zip",
      "city",
      "country",
    ]);
    expect(customerFieldNames("unbekannt")).toEqual(["type", "street", "zip", "city", "country"]);
  });
});

describe("missingFieldsMessage", () => {
  const LABELS = new Map([
    ["companyName", "Firmenname"],
    ["firstName", "Vorname"],
    ["lastName", "Nachname"],
    ["street", "Strasse"],
    ["zip", "PLZ"],
    ["city", "Ort"],
    ["country", "Land"],
  ]);

  function labelOf(field) {
    return LABELS.get(field);
  }

  it("A-14: nennt alle leeren Pflichtfelder in der Reihenfolge des Formulars", () => {
    const errors = validateCustomer({ ...MUSTER_AG, zip: "", companyName: " " });

    expect(missingFieldsMessage(errors, CUSTOMER_TYPE.COMPANY, labelOf)).toBe(
      "Bitte alle Pflichtfelder ausfüllen: Firmenname, PLZ.",
    );
  });

  it("A-14: nennt bei einer Privatperson Vorname und Nachname", () => {
    const errors = validateCustomer({ ...HANS_MEIER, firstName: "", lastName: "", country: "" });

    expect(missingFieldsMessage(errors, CUSTOMER_TYPE.PRIVATE, labelOf)).toBe(
      "Bitte alle Pflichtfelder ausfüllen: Vorname, Nachname, Land.",
    );
  });

  it("A-14: nennt nur leere Felder, nicht zu lange oder eine falsche PLZ", () => {
    const errors = validateCustomer({ ...MUSTER_AG, zip: "600", city: "x".repeat(MAX_TEXT_LENGTH + 1) });

    expect(missingFieldsMessage(errors, CUSTOMER_TYPE.COMPANY, labelOf)).toBeNull();
  });

  it("A-14: gibt ohne Fehler keine Meldung", () => {
    expect(missingFieldsMessage({}, CUSTOMER_TYPE.COMPANY, labelOf)).toBeNull();
  });

  it("A-14: nennt auch ein leeres Feld, das erst das Backend meldet", () => {
    const errors = { country: "Bitte ein Land eingeben." };

    expect(missingFieldsMessage(errors, CUSTOMER_TYPE.COMPANY, labelOf)).toBe(
      "Bitte alle Pflichtfelder ausfüllen: Land.",
    );
  });

  it("A-14: gibt bei einer unbekannten Art nur die Felder der Adresse an", () => {
    const errors = { companyName: "Bitte einen Firmennamen eingeben.", street: "Bitte eine Strasse eingeben." };

    expect(missingFieldsMessage(errors, "unbekannt", labelOf)).toBe("Bitte alle Pflichtfelder ausfüllen: Strasse.");
  });
});

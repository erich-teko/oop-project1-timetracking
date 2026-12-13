import { describe, expect, it } from "vitest";
import { ApiError } from "../../src/api/ApiError.js";
import { GENERAL_ERROR, formErrorsFrom, hasNoErrors } from "../../src/lib/formErrors.js";

const AUTH_FIELDS = ["username", "password"];

describe("formErrorsFrom", () => {
  it("AK-01.2: zeigt \"Benutzername bereits vergeben\" beim Benutzernamen", () => {
    const error = new ApiError("Benutzername bereits vergeben", { status: 409, field: "username" });

    expect(formErrorsFrom(error, AUTH_FIELDS)).toEqual({
      username: "Benutzername bereits vergeben",
    });
  });

  it("AK-01.5: zeigt die Meldung zum häufigen Passwort beim Passwortfeld", () => {
    const error = new ApiError("Dieses Passwort ist zu häufig. Bitte ein anderes wählen.", {
      status: 400,
      field: "password",
    });

    expect(formErrorsFrom(error, AUTH_FIELDS)).toEqual({
      password: "Dieses Passwort ist zu häufig. Bitte ein anderes wählen.",
    });
  });

  it("AK-01.6: zeigt die Meldung zum Benutzernamen im Passwort beim Passwortfeld", () => {
    const error = new ApiError("Das Passwort darf den Benutzernamen nicht enthalten.", {
      status: 400,
      field: "password",
    });

    expect(formErrorsFrom(error, AUTH_FIELDS)).toEqual({
      password: "Das Passwort darf den Benutzernamen nicht enthalten.",
    });
  });

  it("AK-01.7: zeigt die Meldung zum wiederholten Zeichen beim Passwortfeld", () => {
    const error = new ApiError(
      "Das Passwort darf nicht aus einem einzigen wiederholten Zeichen bestehen.",
      { status: 400, field: "password" },
    );

    expect(formErrorsFrom(error, AUTH_FIELDS)).toEqual({
      password: "Das Passwort darf nicht aus einem einzigen wiederholten Zeichen bestehen.",
    });
  });

  it("AK-02.2: zeigt \"Benutzername oder Passwort falsch\" allgemein", () => {
    const error = new ApiError("Benutzername oder Passwort falsch", { status: 401 });

    expect(formErrorsFrom(error, AUTH_FIELDS)).toEqual({
      [GENERAL_ERROR]: "Benutzername oder Passwort falsch",
    });
  });

  it("AK-02.4: zeigt die Meldung zur Sperre allgemein", () => {
    const error = new ApiError("Zu viele Fehlversuche. Bitte später erneut versuchen.", {
      status: 401,
    });

    expect(formErrorsFrom(error, AUTH_FIELDS)).toEqual({
      [GENERAL_ERROR]: "Zu viele Fehlversuche. Bitte später erneut versuchen.",
    });
  });

  it("zeigt die Meldung allgemein, wenn das Feld nicht im Formular vorkommt", () => {
    const error = new ApiError("Der Name fehlt.", { status: 400, field: "name" });

    expect(formErrorsFrom(error, AUTH_FIELDS)).toEqual({ [GENERAL_ERROR]: "Der Name fehlt." });
  });

  it("zeigt die Meldung allgemein, wenn die API nicht erreichbar ist", () => {
    const error = new ApiError(
      "Die API ist nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.",
    );

    expect(formErrorsFrom(error, AUTH_FIELDS)).toEqual({
      [GENERAL_ERROR]: "Die API ist nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.",
    });
  });

  it("NFR-03: zeigt bei einem unerwarteten Fehler keine technischen Details", () => {
    const error = new TypeError("Cannot read properties of undefined (reading 'id')");

    expect(formErrorsFrom(error, AUTH_FIELDS)).toEqual({
      [GENERAL_ERROR]: "Ein unerwarteter Fehler ist aufgetreten. Bitte später erneut versuchen.",
    });
  });
});

describe("hasNoErrors", () => {
  it("meldet ein leeres Ergebnis als fehlerfrei", () => {
    expect(hasNoErrors({})).toBe(true);
  });

  it("meldet ein Ergebnis mit einer Meldung als fehlerhaft", () => {
    expect(hasNoErrors({ companyName: "Bitte einen Firmennamen eingeben." })).toBe(false);
  });
});

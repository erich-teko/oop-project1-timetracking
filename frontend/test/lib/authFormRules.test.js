import { describe, expect, it } from "vitest";
import { validateLogin, validateRegistration } from "../../src/lib/authFormRules.js";
import { hasNoErrors } from "../../src/lib/formErrors.js";

const VALID_USERNAME = "anna.muster";
const VALID_PASSWORD = "kaffeetasseblau";

describe("validateRegistration", () => {
  it("AK-01.1: akzeptiert gültige Eingaben", () => {
    const errors = validateRegistration({ username: VALID_USERNAME, password: VALID_PASSWORD });

    expect(errors).toEqual({});
    expect(hasNoErrors(errors)).toBe(true);
  });

  it("AK-01.3: meldet ein Passwort mit 11 Zeichen beim Passwortfeld", () => {
    const errors = validateRegistration({ username: VALID_USERNAME, password: "x".repeat(11) });

    expect(errors.password).toBe("Das Passwort muss 12 bis 64 Zeichen lang sein.");
    expect(errors.username).toBeUndefined();
    expect(hasNoErrors(errors)).toBe(false);
  });

  it("AK-01.4: meldet den Benutzernamen \"ab\" beim Benutzernamen", () => {
    const errors = validateRegistration({ username: "ab", password: VALID_PASSWORD });

    expect(errors.username).toBe("Der Benutzername muss 3 bis 30 Zeichen lang sein.");
    expect(errors.password).toBeUndefined();
  });

  it("AK-01.8: meldet ein Passwort mit 65 Zeichen beim Passwortfeld", () => {
    const errors = validateRegistration({ username: VALID_USERNAME, password: "x".repeat(65) });

    expect(errors.password).toBe("Das Passwort muss 12 bis 64 Zeichen lang sein.");
  });

  it("FR-04: akzeptiert Passwörter mit genau 12 und genau 64 Zeichen", () => {
    expect(validateRegistration({ username: VALID_USERNAME, password: "x".repeat(12) })).toEqual({});
    expect(validateRegistration({ username: VALID_USERNAME, password: "x".repeat(64) })).toEqual({});
  });

  it("FR-03: akzeptiert Benutzernamen mit genau 3 und genau 30 Zeichen", () => {
    expect(validateRegistration({ username: "abc", password: VALID_PASSWORD })).toEqual({});
    expect(validateRegistration({ username: "a".repeat(30), password: VALID_PASSWORD })).toEqual({});
  });

  it("FR-03: meldet einen Benutzernamen mit 31 Zeichen", () => {
    const errors = validateRegistration({ username: "a".repeat(31), password: VALID_PASSWORD });

    expect(errors.username).toBe("Der Benutzername muss 3 bis 30 Zeichen lang sein.");
  });

  it("FR-03: meldet unerlaubte Zeichen im Benutzernamen", () => {
    const errors = validateRegistration({ username: "anna muster", password: VALID_PASSWORD });

    expect(errors.username).toBe("Erlaubt sind nur a–z, 0–9, Punkt, Bindestrich und Unterstrich.");
  });

  it("FR-02: akzeptiert Grossbuchstaben, weil das Backend sie umwandelt", () => {
    expect(validateRegistration({ username: "Anna.Muster", password: VALID_PASSWORD })).toEqual({});
  });

  it("meldet leere Felder bei beiden Feldern", () => {
    expect(validateRegistration({ username: "", password: "" })).toEqual({
      username: "Bitte einen Benutzernamen eingeben.",
      password: "Bitte ein Passwort eingeben.",
    });
  });
});

describe("validateLogin", () => {
  it("AK-02.1: akzeptiert ausgefüllte Felder", () => {
    expect(validateLogin({ username: VALID_USERNAME, password: VALID_PASSWORD })).toEqual({});
  });

  it("meldet leere Felder bei beiden Feldern", () => {
    expect(validateLogin({ username: "", password: "" })).toEqual({
      username: "Bitte einen Benutzernamen eingeben.",
      password: "Bitte ein Passwort eingeben.",
    });
  });

  it("prüft bei der Anmeldung keine Regeln der Registrierung", () => {
    expect(validateLogin({ username: "ab", password: "kurz" })).toEqual({});
  });
});

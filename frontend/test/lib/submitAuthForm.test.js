import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../../src/api/ApiError.js";
import { validateLogin, validateRegistration } from "../../src/lib/authFormRules.js";
import { GENERAL_ERROR } from "../../src/lib/formErrors.js";
import { submitAuthForm } from "../../src/lib/submitAuthForm.js";

const ANNA = { id: 1, username: "anna.muster" };

describe("submitAuthForm", () => {
  it("AK-01.1: sendet gültige Eingaben und liefert den Benutzer", async () => {
    const submit = vi.fn().mockResolvedValue(ANNA);
    const values = { username: "anna.muster", password: "kaffeetasseblau" };

    const result = await submitAuthForm({ values, validate: validateRegistration, submit });

    expect(submit).toHaveBeenCalledWith(values);
    expect(result).toEqual({ user: ANNA, errors: {} });
  });

  it("AK-01.3: sendet bei einem Passwort mit 11 Zeichen keine Anfrage", async () => {
    const submit = vi.fn();
    const values = { username: "anna.muster", password: "x".repeat(11) };

    const result = await submitAuthForm({ values, validate: validateRegistration, submit });

    expect(submit).not.toHaveBeenCalled();
    expect(result.user).toBeNull();
    expect(result.errors.password).toBe("Das Passwort muss 12 bis 64 Zeichen lang sein.");
  });

  it("AK-01.4: sendet beim Benutzernamen \"ab\" keine Anfrage", async () => {
    const submit = vi.fn();
    const values = { username: "ab", password: "kaffeetasseblau" };

    const result = await submitAuthForm({ values, validate: validateRegistration, submit });

    expect(submit).not.toHaveBeenCalled();
    expect(result.errors.username).toBe("Der Benutzername muss 3 bis 30 Zeichen lang sein.");
  });

  it("AK-01.2: zeigt den Fehler der API beim Benutzernamen", async () => {
    const submit = vi.fn().mockRejectedValue(
      new ApiError("Benutzername bereits vergeben", { status: 409, field: "username" }),
    );
    const values = { username: "Anna.Muster", password: "kaffeetasseblau" };

    const result = await submitAuthForm({ values, validate: validateRegistration, submit });

    expect(result).toEqual({ user: null, errors: { username: "Benutzername bereits vergeben" } });
  });

  it("AK-02.1: meldet mit korrekten Daten an", async () => {
    const submit = vi.fn().mockResolvedValue(ANNA);
    const values = { username: "anna.muster", password: "kaffeetasseblau" };

    const result = await submitAuthForm({ values, validate: validateLogin, submit });

    expect(result.user).toEqual(ANNA);
  });

  it("AK-02.2: zeigt \"Benutzername oder Passwort falsch\" allgemein", async () => {
    const submit = vi.fn().mockRejectedValue(
      new ApiError("Benutzername oder Passwort falsch", { status: 401 }),
    );
    const values = { username: "anna.muster", password: "falschespasswort" };

    const result = await submitAuthForm({ values, validate: validateLogin, submit });

    expect(result).toEqual({
      user: null,
      errors: { [GENERAL_ERROR]: "Benutzername oder Passwort falsch" },
    });
  });
});
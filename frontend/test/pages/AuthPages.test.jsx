import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import LoginPage from "../../src/pages/LoginPage.jsx";
import RegisterPage from "../../src/pages/RegisterPage.jsx";

function noop() {}

describe("LoginPage", () => {
  const html = renderToStaticMarkup(<LoginPage onLogin={noop} onShowRegister={noop} />);

  it("zeigt Benutzername, Passwort und den Knopf Anmelden", () => {
    expect(html).toContain("<h2");
    expect(html).toContain("Benutzername");
    expect(html).toContain('type="password"');
    expect(html).toContain("Anmelden</button>");
  });

  it("lässt den Browser gespeicherte Passwörter einsetzen", () => {
    expect(html).toContain('autoComplete="current-password"');
  });

  it("bietet den Weg zur Registrierung", () => {
    expect(html).toContain("Jetzt registrieren");
  });
});

describe("RegisterPage", () => {
  const html = renderToStaticMarkup(<RegisterPage onRegister={noop} onShowLogin={noop} />);

  it("zeigt Benutzername, Passwort und den Knopf Konto erstellen", () => {
    expect(html).toContain("Registrieren</h2>");
    expect(html).toContain("Benutzername");
    expect(html).toContain('type="password"');
    expect(html).toContain("Konto erstellen</button>");
  });

  it("lässt den Browser ein neues Passwort vorschlagen", () => {
    expect(html).toContain('autoComplete="new-password"');
  });

  it("bietet den Weg zur Anmeldung", () => {
    expect(html).toContain("Zur Anmeldung");
  });
});
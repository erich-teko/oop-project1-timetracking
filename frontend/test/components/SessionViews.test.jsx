import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import AuthScreen from "../../src/components/AuthScreen.jsx";
import MainLayout from "../../src/components/MainLayout.jsx";

const THEME_LABEL = "Helles oder dunkles Theme wählen";

function noop() {}

describe("AuthScreen", () => {
  it("AK-03.2: zeigt ohne Sitzung zuerst die Anmeldeseite", () => {
    const html = renderToStaticMarkup(<AuthScreen onSignIn={noop} />);

    expect(html).toContain("Anmelden</h2>");
    expect(html).not.toContain("Registrieren</h2>");
  });

  it("A-16: bietet den Wechsel des Themes schon vor der Anmeldung", () => {
    const html = renderToStaticMarkup(<AuthScreen onSignIn={noop} />);

    expect(html).toContain(THEME_LABEL);
  });

  it("zeigt einen Fehler bei der Prüfung der Sitzung", () => {
    const sessionError = new Error(
      "Die API ist nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.",
    );
    const html = renderToStaticMarkup(<AuthScreen sessionError={sessionError} onSignIn={noop} />);

    expect(html).toContain('role="alert"');
    expect(html).toContain("Die API ist nicht erreichbar.");
  });
});

describe("MainLayout", () => {
  const html = renderToStaticMarkup(<MainLayout onLogout={async () => {}} />);

  it("AK-03.1: bietet den Knopf Abmelden", () => {
    expect(html).toContain("Abmelden");
  });

  it("A-16: bietet den Wechsel des Themes", () => {
    expect(html).toContain(THEME_LABEL);
  });

  it("AK-01.1: zeigt die Startseite mit der Navigation", () => {
    expect(html).toContain("Freelancer Zeiterfassung");
    expect(html).toContain("Kunden");
    expect(html).toContain("Auswertungen");
  });
});
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ApiError } from "@/api/ApiError";
import AuthScreen from "../../src/components/AuthScreen.jsx";
import MainLayout from "../../src/components/MainLayout.jsx";

const API_STATUS_TITLE = "Verbindung zur API";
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
    const sessionError = new ApiError("API-Fehler: 500", { status: 500 });
    const html = renderToStaticMarkup(<AuthScreen sessionError={sessionError} onSignIn={noop} />);

    expect(html).toContain('role="alert"');
    expect(html).toContain("API-Fehler: 500");
  });

  it("zeigt den Status der API schon vor der Anmeldung", () => {
    const html = renderToStaticMarkup(<AuthScreen onSignIn={noop} />);

    expect(html).toContain(API_STATUS_TITLE);
  });

  it("überlässt eine nicht erreichbare API der Statusanzeige, ohne zusätzliche Meldung", () => {
    const sessionError = new ApiError("Die API ist nicht erreichbar.", { isUnreachable: true });
    const html = renderToStaticMarkup(<AuthScreen sessionError={sessionError} onSignIn={noop} />);

    expect(html).toContain(API_STATUS_TITLE);
    expect(html).not.toContain('role="alert"');
  });
});

describe("MainLayout", () => {
  const html = renderToStaticMarkup(<MainLayout onLogout={async () => {}} />);

  it("zeigt den Status der API", () => {
    expect(html).toContain(API_STATUS_TITLE);
  });

  it("AK-03.1: bietet den Knopf Abmelden", () => {
    expect(html).toContain("Abmelden");
  });

  it("A-16: bietet den Wechsel des Themes", () => {
    expect(html).toContain(THEME_LABEL);
  });

  it("AK-01.1: zeigt die Startseite mit der Navigation", () => {
    expect(html).toContain("Freelancer Zeiterfassung");
    expect(html).toContain("Kunden");
    expect(html).toContain("Wochenauswertung");
    expect(html).toContain("Projektauswertung");
  });

  it("AK-19.3: zeigt ohne offene Zeit vom Vortag keinen Hinweis", () => {
    expect(html).not.toContain("Offene Zeit seit");
  });

  it("US-14 / NFR-07: zeigt die Stoppuhr schon auf der Startseite, beim Laden ohne Stoppen", () => {
    expect(html).toContain('aria-label="Stoppuhr"');
    expect(html).toContain("Starten");
    expect(html).not.toContain("Stoppen");
  });
});

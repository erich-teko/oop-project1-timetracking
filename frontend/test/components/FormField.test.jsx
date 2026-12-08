import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import FormField from "../../src/components/FormField.jsx";

function render(props) {
  return renderToStaticMarkup(
    <FormField id="password" label="Passwort" type="password" value="" onChange={() => {}} {...props} />,
  );
}

describe("FormField", () => {
  it("verknüpft Beschriftung und Eingabefeld", () => {
    const html = render();

    expect(html).toContain('for="password"');
    expect(html).toContain('id="password"');
    expect(html).toContain("Passwort");
    expect(html).toContain('type="password"');
  });

  it("NFR-03: zeigt die Meldung beim Feld und markiert es als ungültig", () => {
    const html = render({ error: "Das Passwort muss 12 bis 64 Zeichen lang sein." });

    expect(html).toContain("Das Passwort muss 12 bis 64 Zeichen lang sein.");
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="password-error"');
    expect(html).toContain('id="password-error"');
  });

  it("zeigt ohne Fehler keine Meldung", () => {
    const html = render();

    expect(html).toContain('aria-invalid="false"');
    expect(html).not.toContain("aria-describedby");
    expect(html).not.toContain("password-error");
  });
});
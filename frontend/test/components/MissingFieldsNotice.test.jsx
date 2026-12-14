import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import MissingFieldsNotice from "../../src/components/MissingFieldsNotice.jsx";

describe("MissingFieldsNotice", () => {
  it("A-14: zeigt die Sammelmeldung über dem Formular mit Alert-Rolle", () => {
    const html = renderToStaticMarkup(
      <MissingFieldsNotice message="Bitte alle Pflichtfelder ausfüllen: Firmenname, PLZ." />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Bitte alle Pflichtfelder ausfüllen: Firmenname, PLZ.");
  });

  it("A-14: zeigt ohne leere Pflichtfelder nichts", () => {
    expect(renderToStaticMarkup(<MissingFieldsNotice message={null} />)).toBe("");
  });
});

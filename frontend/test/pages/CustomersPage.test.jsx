import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import CustomersPage, { CustomersContent } from "../../src/pages/CustomersPage.jsx";
import { ApiError } from "../../src/api/ApiError.js";

function noop() {}

const CUSTOMERS = Object.freeze([
  { id: 2, type: "private", displayName: "Meier Hans", city: "Zug", projectCount: 0 },
  { id: 1, type: "company", displayName: "Muster AG", city: "Luzern", projectCount: 0 },
]);

const MUSTER_AG = Object.freeze({
  id: 1,
  type: "company",
  displayName: "Muster AG",
  companyName: "Muster AG",
  street: "Bahnhofstrasse 1",
  zip: "6003",
  city: "Luzern",
  country: "Schweiz",
});

function renderContent(props) {
  return renderToStaticMarkup(
    <CustomersContent
      form={null}
      customers={CUSTOMERS}
      isLoading={false}
      loadError={undefined}
      isDeleting={false}
      onEdit={noop}
      onDelete={noop}
      onSaved={noop}
      onCancel={noop}
      onReload={noop}
      {...props}
    />,
  );
}

describe("CustomersPage", () => {
  it("US-05: zeigt den Titel und den Knopf Kunde erfassen", () => {
    const html = renderToStaticMarkup(<CustomersPage />);

    expect(html).toContain("Kunden</h2>");
    expect(html).toContain("Kunde erfassen");
  });
});

describe("CustomersContent", () => {
  it("AK-08.1: zeigt die Kundenliste", () => {
    const html = renderContent();

    expect(html).toContain("Meier Hans");
    expect(html).toContain("Muster AG");
  });

  it("AK-08.3: zeigt \"Noch keine Kunden erfasst\"", () => {
    expect(renderContent({ customers: [] })).toContain("Noch keine Kunden erfasst");
  });

  it("zeigt während des Ladens einen Hinweis statt der Liste", () => {
    const html = renderContent({ isLoading: true, customers: [] });

    expect(html).toContain("Kunden werden geladen ...");
    expect(html).not.toContain("Noch keine Kunden erfasst");
  });

  it("NFR-03: zeigt einen Fehler beim Laden mit dem Knopf Erneut laden", () => {
    const loadError = new ApiError("Die API ist nicht erreichbar. Bitte Verbindung prüfen und erneut versuchen.");

    const html = renderContent({ loadError, customers: [] });

    expect(html).toContain('role="alert"');
    expect(html).toContain("Die API ist nicht erreichbar.");
    expect(html).toContain("Erneut laden");
  });

  it("US-05: zeigt das Formular zum Erfassen statt der Liste", () => {
    const html = renderContent({ form: { customer: undefined } });

    expect(html).toContain("Kunde erfassen</h3>");
    expect(html).not.toContain("Meier Hans");
  });

  it("US-07: zeigt das Formular zum Bearbeiten mit den Werten des Kunden", () => {
    const html = renderContent({ form: { customer: MUSTER_AG } });

    expect(html).toContain("Kunde &quot;Muster AG&quot; bearbeiten</h3>");
    expect(html).toContain('value="Luzern"');
  });

  it("sperrt die Knöpfe der Liste, solange ein Löschen läuft", () => {
    const html = renderContent({ isDeleting: true });

    expect(html).toContain(" disabled=\"\"");
  });
});

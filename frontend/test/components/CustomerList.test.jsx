import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import CustomerList from "../../src/components/CustomerList.jsx";
import DeleteCustomerDialog from "../../src/components/DeleteCustomerDialog.jsx";

function noop() {}

/** Kundenliste, wie sie sortiert vom Backend kommt (AK-08.2). */
const CUSTOMERS = Object.freeze([
  { id: 2, type: "private", displayName: "Meier Hans", city: "Zug", projectCount: 0 },
  { id: 1, type: "company", displayName: "Muster AG", city: "Luzern", projectCount: 3 },
]);

function render(props) {
  return renderToStaticMarkup(<CustomerList customers={CUSTOMERS} onEdit={noop} onDelete={noop} {...props} />);
}

/** Text der Zellen einer Zeile, ohne HTML. */
function rowTexts(html) {
  const rows = html.match(/<tr[^>]*data-slot="table-row"[^>]*>.*?<\/tr>/g);
  return rows.map((row) => row.match(/<td[^>]*>(.*?)<\/td>/g)).filter(Boolean)
    .map((cells) => cells.slice(0, 3).map((cell) => cell.replace(/<[^>]+>/g, "")));
}

describe("CustomerList", () => {
  it("AK-08.3: zeigt \"Noch keine Kunden erfasst\" ohne Tabelle", () => {
    const html = render({ customers: [] });

    expect(html).toContain("Noch keine Kunden erfasst");
    expect(html).not.toContain("<table");
  });

  it("AK-08.1: zeigt pro Kunde Anzeigename, Ort und Anzahl Projekte", () => {
    const html = render();

    expect(html).toContain(">Name</th>");
    expect(html).toContain(">Ort</th>");
    expect(html).toContain(">Projekte</th>");
    expect(rowTexts(html)).toEqual([
      ["Meier Hans", "Zug", "0"],
      ["Muster AG", "Luzern", "3"],
    ]);
  });

  it("AK-08.2: übernimmt die Reihenfolge des Backends unverändert", () => {
    const html = render();

    expect(html.indexOf("Meier Hans")).toBeLessThan(html.indexOf("Muster AG"));
  });

  it("US-07, US-09: bietet pro Kunde Bearbeiten und Löschen mit eindeutigem Namen", () => {
    const html = render();

    expect(html).toContain('aria-label="Muster AG bearbeiten"');
    expect(html).toContain('aria-label="Muster AG löschen"');
    expect(html).toContain('aria-label="Meier Hans löschen"');
  });

  it("sperrt die Knöpfe, solange eine Anfrage läuft", () => {
    const html = render({ customers: [CUSTOMERS[1]], disabled: true });

    expect(html.match(/ disabled=""/g)).toHaveLength(2);
  });
});

describe("DeleteCustomerDialog", () => {
  it("AK-09.1: zeigt zuerst nur den Knopf Löschen, die Rückfrage ist geschlossen", () => {
    const html = renderToStaticMarkup(<DeleteCustomerDialog customer={CUSTOMERS[1]} onConfirm={noop} />);

    expect(html).toContain("Löschen");
    expect(html).toContain('aria-label="Muster AG löschen"');
    expect(html).not.toContain("Abbrechen");
  });
});

import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import CustomerForm from "../../src/components/CustomerForm.jsx";

function noop() {}

/** Kunde "Muster AG" in Luzern, wie ihn die API liefert (AK-07.1). */
const MUSTER_AG = Object.freeze({
  id: 4,
  type: "company",
  displayName: "Muster AG",
  companyName: "Muster AG",
  contactPerson: "",
  uidNumber: "",
  street: "Bahnhofstrasse 1",
  zip: "6003",
  city: "Luzern",
  country: "Schweiz",
  projectCount: 0,
});

/** Kunde "Meier Hans" (AK-06.1). */
const HANS_MEIER = Object.freeze({
  id: 5,
  type: "private",
  displayName: "Meier Hans",
  firstName: "Hans",
  lastName: "Meier",
  street: "Seestrasse 5",
  zip: "6300",
  city: "Zug",
  country: "Schweiz",
  projectCount: 0,
});

function render(customer) {
  return renderToStaticMarkup(
    <CustomerForm customer={customer} onSubmit={noop} onSaved={noop} onCancel={noop} />,
  );
}

describe("CustomerForm beim Erfassen", () => {
  const html = render();

  it("US-05: zeigt den Titel und wählt zuerst die Art Firma", () => {
    expect(html).toContain("Kunde erfassen</h3>");
    const radios = html.match(/<input type="radio"[^>]*>/g);
    expect(radios).toHaveLength(2);
    expect(radios[0]).toContain('value="company"');
    expect(radios[0]).toContain('checked=""');
    expect(radios[1]).toContain('value="private"');
    expect(radios[1]).not.toContain("checked");
  });

  it("US-06: bietet die Art Privatperson zur Wahl an", () => {
    expect(html).toContain("Privatperson");
    expect(html).toContain("Art des Kunden");
  });

  it("AK-05.1: hat die Felder Firmenname, Strasse, PLZ, Ort und Land", () => {
    for (const label of ["Firmenname", "Strasse", "PLZ", "Ort", "Land"]) {
      expect(html).toContain(`>${label}</label>`);
    }
  });

  it("AK-05.4: bezeichnet Kontaktperson und UID-Nummer als freiwillig", () => {
    expect(html).toContain("Kontaktperson (freiwillig)");
    expect(html).toContain("UID-Nummer (freiwillig)");
  });

  it("FR-09: belegt das Land mit \"Schweiz\" vor", () => {
    expect(html).toMatch(/id="customer-country"[^>]*value="Schweiz"|value="Schweiz"[^>]*id="customer-country"/);
  });

  it("A-15: begrenzt jedes Textfeld auf 100 Zeichen", () => {
    const inputs = html.match(/<input(?![^>]*type="radio")[^>]*>/g);

    expect(inputs).toHaveLength(7);
    for (const input of inputs) {
      expect(input).toContain('maxLength="100"');
    }
  });

  it("zeigt am Anfang keine Fehler", () => {
    expect(html).not.toContain('role="alert"');
    expect(html).not.toContain('aria-invalid="true"');
  });

  it("bietet Speichern und Abbrechen", () => {
    expect(html).toContain("Speichern");
    expect(html).toContain("Abbrechen");
  });
});

describe("CustomerForm beim Bearbeiten", () => {
  it("US-07: zeigt den Namen im Titel und füllt die Felder", () => {
    const html = render(MUSTER_AG);

    expect(html).toContain("Kunde &quot;Muster AG&quot; bearbeiten</h3>");
    expect(html).toContain('value="Bahnhofstrasse 1"');
    expect(html).toContain('value="Luzern"');
  });

  it("AK-07.3: zeigt die Art nur an und bietet keine Auswahl", () => {
    const html = render(MUSTER_AG);

    expect(html).toContain("Firma");
    expect(html).not.toContain('type="radio"');
  });

  it("AK-07.3: zeigt bei einem Privatkunden Vor- und Nachname statt Firmenname", () => {
    const html = render(HANS_MEIER);

    expect(html).toContain("Privatperson");
    expect(html).toContain(">Vorname</label>");
    expect(html).toContain(">Nachname</label>");
    expect(html).not.toContain("Firmenname");
    expect(html).toContain('value="Meier"');
  });
});

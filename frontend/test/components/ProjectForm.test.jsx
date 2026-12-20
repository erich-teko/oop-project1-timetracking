import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ProjectForm from "../../src/components/ProjectForm.jsx";

function noop() {}

const CUSTOMERS = [{ id: 1, displayName: "Muster AG" }];
const PROJECT = {
  id: 5,
  customerId: 1,
  name: "Website",
  description: "Neue Website",
  targetHours: 40,
  status: "ACTIVE",
};

function render(props = {}) {
  return renderToStaticMarkup(
    <ProjectForm
      customers={CUSTOMERS}
      customerName="Muster AG"
      onSubmit={noop}
      onSaved={noop}
      onCancel={noop}
      {...props}
    />,
  );
}

describe("ProjectForm", () => {
  it("AK-10.1: zeigt Kunden-, Namens-, Beschreibungs- und Zielstundenfelder", () => {
    const html = render();

    expect(html).toContain("Projekt erfassen</h3>");
    expect(html).toContain("Muster AG");
    expect(html).toContain('id="project-name"');
    expect(html).toContain('id="project-description"');
    expect(html).toContain('id="project-target-hours"');
    expect(html).toContain("Auftragsbeschreibung (optional)");
  });

  it("AK-11.3: erlaubt beim Bearbeiten keine Kundenauswahl", () => {
    const html = render({ project: PROJECT });

    expect(html).toContain("Projekt &quot;Website&quot; bearbeiten</h3>");
    expect(html).toContain("Kunde:</span> Muster AG");
    expect(html).not.toContain('id="project-customer"');
    expect(html).toContain(">Neue Website</textarea>");
    expect(html).toContain('value="40"');
  });
});

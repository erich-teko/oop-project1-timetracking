import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import DateTimeField from "../../src/components/DateTimeField.jsx";
import SelectField from "../../src/components/SelectField.jsx";
import TimeEntryForm from "../../src/components/TimeEntryForm.jsx";

function noop() {}

const PROJECTS = [{ value: 1, label: "Website (Muster AG)" }];
const ENTRY = Object.freeze({
  id: 5, projectId: 1, startDate: "2026-11-23", startTime: "13:00", endDate: "2026-11-23", endTime: "15:00", isRunning: false,
  dayMinutes: 120, durationMinutes: 120, customerName: "Muster AG", projectName: "Website", projectClosed: false, description: "Analyse",
});

function render(props = {}) {
  return renderToStaticMarkup(
    <TimeEntryForm date="2026-11-23" projects={PROJECTS} onSubmit={noop} onSaved={noop} onCancel={noop} {...props} />,
  );
}

/** Wert des Eingabefelds mit diesem Namen. */
function valueOf(html, name) {
  const input = html.match(new RegExp(`<input[^>]*name="${name}"[^>]*>`))[0];
  return input.match(/value="([^"]*)"/)[1];
}

describe("TimeEntryForm (#63)", () => {
  it("US-16: zeigt ein leeres Formular mit dem angezeigten Tag", () => {
    const html = render();

    expect(html).toContain("Zeit erfassen</h3>");
    expect(html).toContain("Website (Muster AG)");
    expect(valueOf(html, "startDate")).toBe("2026-11-23");
    expect(valueOf(html, "endDate")).toBe("2026-11-23");
    expect(valueOf(html, "startTime")).toBe("");
  });

  it("AK-17.1: zeigt beim Bearbeiten die Werte des Eintrags", () => {
    const html = render({ entry: ENTRY });

    expect(html).toContain("Zeit bearbeiten</h3>");
    expect(html).toContain('<option value="1" selected="">');
    expect(html).toContain(">Analyse</textarea>");
    expect(valueOf(html, "startTime")).toBe("13:00");
    expect(valueOf(html, "endTime")).toBe("15:00");
  });

  it("US-17 / A-21: zeigt bei einer offenen Zeit nur das Datum des Endes", () => {
    const html = render({ entry: { ...ENTRY, isRunning: true, endDate: null, endTime: null } });

    expect(valueOf(html, "endDate")).toBe("2026-11-23");
    expect(valueOf(html, "endTime")).toBe("");
  });

  it("A-21: weist beim Ende darauf hin, dass die Zeit ohne Uhrzeit weiterläuft", () => {
    const html = render();

    expect(html).toContain("Ohne Uhrzeit läuft die Zeit weiter.");
    expect(html.match(/aria-describedby="time-entry-end-hint"/g)).toHaveLength(2);
  });

  it("A-22: behält Zeilenumbrüche der Beschreibung", () => {
    expect(render({ entry: { ...ENTRY, description: "Analyse\nUmsetzung" } })).toContain(">Analyse\nUmsetzung</textarea>");
  });

  it("US-16: weist ohne aktives Projekt auf die Seite Projekte hin", () => {
    expect(render({ projects: [] })).toContain("Es gibt noch kein aktives Projekt.");
  });
});

describe("Felder des Zeitformulars (#63)", () => {
  it("NFR-03: DateTimeField verknüpft die Meldung mit Datum und Uhrzeit", () => {
    const html = renderToStaticMarkup(
      <DateTimeField id="e" name="end" label="Ende" date="" time="" onChange={noop} disabled={false} error="Ende muss nach dem Beginn liegen" />,
    );

    expect(html).toContain('<p id="e-error"');
    expect(html).toContain("Ende muss nach dem Beginn liegen");
    expect(html.match(/aria-describedby="e-error"/g)).toHaveLength(2);
  });

  it("NFR-03: DateTimeField verknüpft Hinweis und Meldung mit den Feldern", () => {
    const html = renderToStaticMarkup(
      <DateTimeField id="e" name="end" label="Ende" date="" time="" onChange={noop} disabled={false} hint="Hinweis" error="Meldung" />,
    );

    expect(html.match(/aria-describedby="e-hint e-error"/g)).toHaveLength(2);
  });

  it("NFR-03: SelectField verknüpft die Meldung mit der Auswahl", () => {
    const html = renderToStaticMarkup(
      <SelectField id="p" label="Projekt" options={PROJECTS} value="" onChange={noop} error="Bitte ein Projekt auswählen." />,
    );

    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('aria-describedby="p-error"');
    expect(html).toContain("Bitte ein Projekt auswählen.");
  });

  it("US-15 / A-21: sperrt Speichern, solange die Stoppuhr die Zeit im offenen Formular stoppt", () => {
    const submitButton = (html) => html.match(/<button[^>]*type="submit"[^>]*>/)[0];

    expect(submitButton(render({ entry: ENTRY, isLocked: true }))).toContain('disabled=""');
    expect(submitButton(render({ entry: ENTRY }))).not.toContain('disabled=""');
  });
});

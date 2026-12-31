import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import Stopwatch, { RunningEntry } from "../../src/components/Stopwatch.jsx";

function noop() {}

const PROJECTS = Object.freeze([
  { value: 1, label: "Website (Muster AG)" },
  { value: 2, label: "Hosting (Muster AG)" },
]);

/** Laufende Zeit wie in AK-14.1. */
const RUNNING = Object.freeze({
  id: 5, projectId: 1, projectName: "Website", description: "Analyse", startDate: "2026-11-23", startTime: "08:00",
});

function render(props) {
  return renderToStaticMarkup(
    <Stopwatch running={null} projects={PROJECTS} onStart={noop} onStop={noop} {...props} />,
  );
}

describe("Stopwatch (#61)", () => {
  it("US-14: bietet Projekt, Beschreibung und Starten an", () => {
    const html = render();

    expect(html).toContain("Website (Muster AG)");
    expect(html).toContain("Hosting (Muster AG)");
    expect(html).toMatch(/<textarea[^>]*name="description"/);
    expect(html).toContain('maxLength="200"');
    expect(html).toContain("Starten");
  });

  it("AK-15.3: Gegeben keine laufende Zeit, dann ist Stoppen nicht verfügbar", () => {
    expect(render({ running: null })).not.toContain("Stoppen");
  });

  it("AK-15.3: zeigt Stoppen auch nicht, solange der Stand noch lädt", () => {
    expect(render({ running: undefined })).not.toContain("Stoppen");
  });

  it("US-15 / AK-14.2: zeigt die laufende Zeit mit Stoppen und bietet weiterhin Starten an", () => {
    const html = render({ running: RUNNING });

    expect(html).toContain("Website</span>");
    expect(html).toContain("Analyse</span>");
    expect(html).toContain("läuft seit 23.11.2026 08:00");
    expect(html).toContain("Stoppen");
    expect(html).toContain("Starten");
  });

  it("A-22: zeigt eine mehrzeilige Beschreibung mit ihren Umbrüchen", () => {
    const html = render({ running: { ...RUNNING, description: "Zeile 1\nZeile 2" } });

    expect(html).toContain('whitespace-pre-wrap">Zeile 1\nZeile 2</span>');
  });

  it("NFR-03: zeigt eine Meldung, wenn das Laden scheitert", () => {
    const html = render({ projects: undefined, running: undefined, loadError: "API-Fehler: 500" });

    expect(html).toContain('role="alert"');
    expect(html).toContain("API-Fehler: 500");
  });

  it("US-14: weist ohne aktives Projekt auf die Seite Projekte hin, aber nicht während des Ladens", () => {
    const hint = "Zum Starten zuerst unter";

    expect(render({ projects: [] })).toContain(hint);
    expect(render({ projects: undefined })).not.toContain(hint);
  });
});

describe("RunningEntry (#61)", () => {
  it("AK-15.1: ruft beim Klick auf Stoppen onStop auf", () => {
    const onStop = vi.fn();
    const element = RunningEntry({ running: RUNNING, disabled: false, onStop });
    const [, stopButton] = element.props.children;

    stopButton.props.onClick();

    expect(onStop).toHaveBeenCalledOnce();
  });
});

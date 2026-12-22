import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import OpenEntryReminder from "../../src/components/OpenEntryReminder.jsx";

/** Hinweis des Backends für AK-19.1: eine Zeit läuft seit dem 22.11.2026 17:00. */
const REMINDER = Object.freeze({ id: 7, date: "2026-11-22", startTime: "17:00" });

/** Der Knopf zum Bearbeiten als React-Element, um sein onClick direkt aufzurufen. */
function editButton(onEdit) {
  const element = OpenEntryReminder({ reminder: REMINDER, onEdit });
  const [, link] = element.props.children;
  return link.type(link.props);
}

describe("OpenEntryReminder (#75)", () => {
  it("AK-19.1: zeigt Offene Zeit seit 22.11.2026 17:00", () => {
    const html = renderToStaticMarkup(<OpenEntryReminder reminder={REMINDER} />);

    expect(html).toContain('role="status"');
    expect(html).toContain("Offene Zeit seit 22.11.2026 17:00");
  });

  it("AK-19.2: bietet mit onEdit einen Link, der die ID des Eintrags weitergibt", () => {
    const onEdit = vi.fn();

    const html = renderToStaticMarkup(<OpenEntryReminder reminder={REMINDER} onEdit={onEdit} />);
    editButton(onEdit).props.onClick();

    expect(html).toContain("Eintrag bearbeiten");
    expect(onEdit).toHaveBeenCalledWith(7);
  });

  it("AK-19.2: zeigt ohne onEdit keinen Link, solange US-17 fehlt", () => {
    const html = renderToStaticMarkup(<OpenEntryReminder reminder={REMINDER} />);

    expect(html).not.toContain("Eintrag bearbeiten");
  });

  it("AK-19.3: zeigt nichts, wenn keine offene Zeit vom Vortag besteht", () => {
    expect(renderToStaticMarkup(<OpenEntryReminder reminder={null} />)).toBe("");
  });
});

import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import DayNavigation, { DayCalendar } from "../../src/components/DayNavigation.jsx";

function noop() {}

const TODAY = "2026-12-02";
const NOV_23 = Object.freeze({
  date: "2026-11-23", previousDate: "2026-11-22", nextDate: "2026-11-24", totalMinutes: 0, entries: [],
});

function createProps(props) {
  return { dayList: NOV_23, today: TODAY, onSelect: noop, onToday: noop, disabled: false, ...props };
}

/** Die Knöpfe als React-Elemente, um ihr onClick direkt aufzurufen. */
function buttons(props) {
  const [previous, picker, next, today] = DayNavigation(createProps(props)).props.children;
  return { previous, picker, next, today };
}

describe("DayNavigation (#63)", () => {
  it("AK-23.5 / NFR-08: zeigt den Tag mit Wochentag als TT.MM.JJJJ", () => {
    const html = renderToStaticMarkup(<DayNavigation {...createProps()} />);

    expect(html).toContain("Mo, 23.11.2026");
    expect(html).toContain('aria-label="Vorheriger Tag"');
    expect(html).toContain('aria-label="Nächster Tag"');
  });

  it("AK-23.5: wählt mit den Pfeilen die Nachbartage aus dem Backend", () => {
    const onSelect = vi.fn();
    const { previous, next } = buttons({ onSelect });

    previous.props.onClick();
    next.props.onClick();

    expect(onSelect.mock.calls).toEqual([["2026-11-22"], ["2026-11-24"]]);
  });

  it("AK-23.5: springt mit Heute zum heutigen Tag", () => {
    const onToday = vi.fn();
    const { today } = buttons({ onToday });

    today.props.onClick();

    expect(today.props.disabled).toBe(false);
    expect(onToday).toHaveBeenCalledTimes(1);
  });

  it("AK-23.5: sperrt Heute, wenn der heutige Tag schon angezeigt wird", () => {
    expect(buttons({ today: NOV_23.date }).today.props.disabled).toBe(true);
  });

  it.each([
    ["kein Tag geladen ist", { dayList: undefined }],
    ["ein Tag lädt", { disabled: true }],
  ])("AK-23.5: sperrt alle Knöpfe, solange %s", (_label, props) => {
    for (const button of Object.values(buttons(props))) {
      expect(button.props.disabled).toBe(true);
    }
  });
});

describe("DayCalendar (#63)", () => {
  const html = renderToStaticMarkup(<DayCalendar date="2026-11-23" today="2026-11-25" onSelect={noop} />);

  it("AK-23.5: zeigt den Monat des Tages auf Deutsch, Woche ab Montag", () => {
    expect(html).toContain("November 2026");
    expect(html.match(/<th aria-label="(.*?)"/)[1]).toBe("Montag");
  });

  it("AK-23.5 / FR-26: markiert den gewählten Tag und heute laut Backend", () => {
    expect(html).toMatch(/aria-label="Montag, 23\. November 2026, ausgewählt"/);
    expect(html).toMatch(/aria-label="Heute, Mittwoch, 25\. November 2026"/);
  });
});

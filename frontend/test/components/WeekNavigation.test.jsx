import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import WeekNavigation, { WeekCalendar } from "../../src/components/WeekNavigation.jsx";
import { WEEK_OF_NOV_23 } from "../support/weekReportFixture.js";

function noop() {}

const TODAY = "2026-12-02";

function createProps(props) {
  return {
    weekReport: WEEK_OF_NOV_23, today: TODAY, onSelect: noop, onCurrentWeek: noop, disabled: false, ...props,
  };
}

/** Die Knöpfe als React-Elemente, um ihr onClick direkt aufzurufen. */
function buttons(props) {
  const [previous, picker, next, currentWeek] = WeekNavigation(createProps(props)).props.children;
  return { previous, picker, next, currentWeek };
}

describe("WeekNavigation (#76)", () => {
  it("NFR-08: zeigt Montag und Sonntag als TT.MM.JJJJ", () => {
    const html = renderToStaticMarkup(<WeekNavigation {...createProps()} />);

    expect(html).toContain("23.11.2026 – 29.11.2026");
    expect(html).toContain('aria-label="Vorherige Woche"');
    expect(html).toContain('aria-label="Nächste Woche"');
  });

  it("A-23: wählt mit den Pfeilen die Nachbarwochen aus dem Backend", () => {
    const onSelect = vi.fn();
    const { previous, next } = buttons({ onSelect });

    previous.props.onClick();
    next.props.onClick();

    expect(onSelect.mock.calls).toEqual([["2026-11-16"], ["2026-11-30"]]);
  });

  it("A-23: springt mit Diese Woche zur aktuellen Woche", () => {
    const onCurrentWeek = vi.fn();
    const { currentWeek } = buttons({ onCurrentWeek });

    currentWeek.props.onClick();

    expect(currentWeek.props.disabled).toBe(false);
    expect(onCurrentWeek).toHaveBeenCalledTimes(1);
  });

  it.each(["2026-11-23", "2026-11-29"])("A-23: sperrt Diese Woche, wenn heute der %s ist", (today) => {
    expect(buttons({ today }).currentWeek.props.disabled).toBe(true);
  });

  it.each([
    ["keine Woche geladen ist", { weekReport: undefined }],
    ["eine Woche lädt", { disabled: true }],
  ])("A-23: sperrt alle Knöpfe, solange %s", (_label, props) => {
    for (const button of Object.values(buttons(props))) {
      expect(button.props.disabled).toBe(true);
    }
  });
});

describe("WeekCalendar (#76)", () => {
  it("A-23 / FR-26: markiert die ganze Woche, Woche ab Montag", () => {
    const html = renderToStaticMarkup(<WeekCalendar weekReport={WEEK_OF_NOV_23} today={TODAY} onSelect={noop} />);

    expect(html).toContain("November 2026");
    expect(html.match(/<th aria-label="(.*?)"/)[1]).toBe("Montag");
    expect(html.match(/<td[^>]*data-selected="true"/g)).toHaveLength(7);
  });

  it("A-23: wählt den angeklickten Tag, auch innerhalb der markierten Woche", () => {
    const onSelect = vi.fn();
    const calendar = WeekCalendar({ weekReport: WEEK_OF_NOV_23, today: TODAY, onSelect });

    calendar.props.onSelect(undefined, new Date(2026, 10, 25));

    expect(onSelect).toHaveBeenCalledWith("2026-11-25");
  });
});

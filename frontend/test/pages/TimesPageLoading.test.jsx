import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import TimesPage from "../../src/pages/TimesPage.jsx";
import { useDayList } from "../../src/hooks/useDayList.js";

vi.mock("../../src/hooks/useDayList.js", () => ({ useDayList: vi.fn() }));

const NOV_23 = Object.freeze({
  date: "2026-11-23", previousDate: "2026-11-22", nextDate: "2026-11-24", totalMinutes: 0, entries: [],
});

/** Der Knopf "Zeit erfassen" als HTML. */
function createButton({ isLoading }) {
  useDayList.mockReturnValue({ dayList: NOV_23, isLoading, error: undefined, reload: vi.fn() });
  const buttons = renderToStaticMarkup(<TimesPage />).match(/<button.*?<\/button>/g);
  return buttons.find((button) => button.includes("Zeit erfassen"));
}

describe("TimesPage beim Blättern (#63)", () => {
  it("US-16: sperrt den Knopf zum Erfassen, solange ein neuer Tag lädt", () => {
    expect(createButton({ isLoading: true })).toContain('disabled=""');
    expect(createButton({ isLoading: false })).not.toContain('disabled=""');
  });
});

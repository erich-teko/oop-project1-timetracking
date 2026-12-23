import { describe, expect, it } from "vitest";
import { MAX_SEGMENTS, formatShare, projectColor, ringSegments } from "../../src/lib/projectRing.js";

function projects(...minutes) {
  return minutes.map((totalMinutes, index) => ({
    projectId: index + 1, projectName: `Projekt ${index + 1}`, customerName: "Muster AG", totalMinutes,
  }));
}

describe("ringSegments (#76)", () => {
  it("AK-24.2: reiht die Projekte mit ihrem Anteil aneinander", () => {
    expect(ringSegments(projects(180, 60), 240)).toEqual([
      { label: "Projekt 1", color: "var(--series-1)", minutes: 180, projectIds: [1], start: 0, share: 0.75 },
      { label: "Projekt 2", color: "var(--series-2)", minutes: 60, projectIds: [2], start: 0.75, share: 0.25 },
    ]);
  });

  it("A-23: Gegeben sechs Projekte, dann hat jedes seinen eigenen Abschnitt", () => {
    const segments = ringSegments(projects(60, 50, 40, 30, 20, 10), 210);

    expect(segments).toHaveLength(MAX_SEGMENTS);
    expect(segments.at(-1)).toMatchObject({ label: "Projekt 6", color: "var(--series-6)" });
  });

  it("A-23: Gegeben sieben Projekte, dann fasst der Ring die zwei kleinsten als Übrige zusammen", () => {
    const segments = ringSegments(projects(60, 50, 40, 30, 20, 10, 10), 220);

    expect(segments).toHaveLength(MAX_SEGMENTS);
    expect(segments.at(-1)).toMatchObject({ label: "Übrige", minutes: 20, projectIds: [6, 7] });
    expect(projectColor(5, 7)).toBe(segments.at(-1).color);
    expect(projectColor(4, 7)).toBe("var(--series-5)");
  });
});

describe("formatShare (#76)", () => {
  it.each([[1, "100 %"], [0.806, "81 %"], [0.001, "< 1 %"], [0, "0 %"]])("AK-24.2: zeigt %s als %s", (share, text) => {
    expect(formatShare(share)).toBe(text);
  });
});

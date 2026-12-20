import { describe, expect, it } from "vitest";
import { projectsKey } from "../../src/hooks/useProjects.js";

describe("projectsKey", () => {
  it("FR-01: gibt jedem Benutzer einen eigenen Schlüssel", () => {
    expect(projectsKey({ id: 1 })).toEqual(["/projects", 1]);
    expect(projectsKey({ id: 2 })).toEqual(["/projects", 2]);
  });

  it("lädt ohne angemeldeten Benutzer nichts", () => {
    expect(projectsKey(null)).toBeNull();
  });
});

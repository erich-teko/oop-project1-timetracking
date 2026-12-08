import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => vi.stubEnv("VITE_API_BASE_URL", "/api"));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Projekte: REST-Client", () => {
  it("AK-10.1 / AK-11.1 / AK-12.1: ruft Projekt-Routen mit der richtigen Methode auf", async () => {
    const mock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 5 }) });
    vi.stubGlobal("fetch", mock);
    const { getProjects, getProjectCustomers, createProject, updateProject, closeProject } = await import("../../src/api/projects.js");
    await getProjects();
    await getProjectCustomers();
    await createProject({ name: "Website", customerId: 1, targetHours: 40 });
    await updateProject(5, { targetHours: 60 });
    await closeProject(5);
    expect(mock).toHaveBeenNthCalledWith(1, "/api/projects");
    expect(mock).toHaveBeenNthCalledWith(2, "/api/projects/customer-options");
    expect(mock).toHaveBeenNthCalledWith(3, "/api/projects", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: '{"name":"Website","customerId":1,"targetHours":40}',
    });
    expect(mock).toHaveBeenNthCalledWith(4, "/api/projects/5", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: '{"targetHours":60}',
    });
    expect(mock).toHaveBeenNthCalledWith(5, "/api/projects/5/close", { method: "POST" });
  });

  it("AK-12.2: reicht die Fehlermeldung zu laufender Zeit ans Frontend weiter", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false, status: 409,
      json: async () => ({ error: { message: "Bitte zuerst die laufende Zeit stoppen" } }),
    }));
    const { closeProject } = await import("../../src/api/projects.js");
    await expect(closeProject(5)).rejects.toThrow("Bitte zuerst die laufende Zeit stoppen");
  });
});

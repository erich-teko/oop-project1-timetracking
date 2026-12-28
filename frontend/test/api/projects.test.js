import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => vi.stubEnv("VITE_API_BASE_URL", "/api"));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("Projekte: REST-Client", () => {
  it("AK-13.1 / AK-13.5: reicht Budgetwerte und mehrzeilige Beschreibung unverändert weiter", async () => {
    const projects = [{
      id: 5, customerId: 1, name: "Website", status: "ACTIVE", targetHours: 40,
      description: "Neue Website\nmit Formular", actualMinutes: 2520, budgetPercent: 105, isOverBudget: true,
    }];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => projects }));
    const { listProjects } = await import("../../src/api/projectApi.js");
    expect(await listProjects()).toEqual(projects);
  });

  it("AK-10.1 / AK-11.1 / AK-12.1: ruft Projekt-Routen mit der richtigen Methode auf", async () => {
    const mock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: 5 }) });
    vi.stubGlobal("fetch", mock);
    const { listProjects, createProject, updateProject, closeProject } = await import("../../src/api/projectApi.js");
    const { listCustomers } = await import("../../src/api/customerApi.js");
    await listProjects();
    await listCustomers();
    await createProject({ name: "Website", customerId: 1, targetHours: 40 });
    await updateProject(5, { name: "Website", description: "", targetHours: 60 });
    await closeProject(5);
    expect(mock).toHaveBeenNthCalledWith(1, "/api/projects", { method: "GET", credentials: "same-origin" });
    expect(mock).toHaveBeenNthCalledWith(2, "/api/customers", { method: "GET", credentials: "same-origin" });
    expect(mock).toHaveBeenNthCalledWith(3, "/api/projects", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: '{"name":"Website","customerId":1,"targetHours":40}', credentials: "same-origin",
    });
    expect(mock).toHaveBeenNthCalledWith(4, "/api/projects/5", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: '{"name":"Website","description":"","targetHours":60}', credentials: "same-origin",
    });
    expect(mock).toHaveBeenNthCalledWith(5, "/api/projects/5/close", { method: "POST", credentials: "same-origin" });
  });

  it("AK-12.2: reicht die Fehlermeldung zu laufender Zeit ans Frontend weiter", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false, status: 409,
      json: async () => ({ error: { message: "Bitte zuerst die laufende Zeit stoppen" } }),
    }));
    const { closeProject } = await import("../../src/api/projectApi.js");
    await expect(closeProject(5)).rejects.toThrow("Bitte zuerst die laufende Zeit stoppen");
  });
});

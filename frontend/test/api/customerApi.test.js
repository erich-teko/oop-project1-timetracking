import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function getCustomerApi() {
  vi.stubEnv("VITE_API_BASE_URL", "/api");
  return import("../../src/api/customerApi.js");
}

function respondWith({ ok, status, body }) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => body,
  }));
}

function sentRequest() {
  const [url, options] = fetch.mock.calls[0];
  return { url, method: options.method, body: options.body };
}

/** Eingaben aus AK-05.1. */
const MUSTER_AG = Object.freeze({
  type: "company",
  companyName: "Muster AG",
  street: "Bahnhofstrasse 1",
  zip: "6003",
  city: "Luzern",
  country: "Schweiz",
});

describe("customerApi", () => {
  it("AK-08.1: lädt die Kundenliste", async () => {
    const list = [{ id: 1, displayName: "Muster AG", city: "Luzern", projectCount: 0 }];
    respondWith({ ok: true, status: 200, body: list });
    const { listCustomers } = await getCustomerApi();

    await expect(listCustomers()).resolves.toEqual(list);
    expect(sentRequest()).toEqual({ url: "/api/customers", method: "GET", body: undefined });
  });

  it("AK-05.1: erfasst einen Firmenkunden", async () => {
    respondWith({ ok: true, status: 201, body: { id: 1, ...MUSTER_AG, displayName: "Muster AG" } });
    const { createCustomer } = await getCustomerApi();

    const customer = await createCustomer(MUSTER_AG);

    expect(customer.displayName).toBe("Muster AG");
    expect(sentRequest()).toEqual({ url: "/api/customers", method: "POST", body: JSON.stringify(MUSTER_AG) });
  });

  it("AK-05.3: gibt Meldung und Feld der PLZ weiter", async () => {
    respondWith({ ok: false, status: 400, body: { error: { message: "PLZ muss 4 Ziffern haben", field: "zip" } } });
    const { createCustomer } = await getCustomerApi();

    const error = await createCustomer({ ...MUSTER_AG, zip: "600" }).catch((caught) => caught);

    expect(error.message).toBe("PLZ muss 4 Ziffern haben");
    expect(error.field).toBe("zip");
  });

  it("AK-07.1: ändert einen Kunden über seine ID", async () => {
    const changed = { ...MUSTER_AG, zip: "6300", city: "Zug" };
    respondWith({ ok: true, status: 200, body: { id: 4, ...changed, displayName: "Muster AG" } });
    const { updateCustomer } = await getCustomerApi();

    const customer = await updateCustomer(4, changed);

    expect(customer.city).toBe("Zug");
    expect(sentRequest()).toEqual({ url: "/api/customers/4", method: "PUT", body: JSON.stringify(changed) });
  });

  it("AK-09.1: löscht einen Kunden über seine ID", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 204 }));
    const { deleteCustomer } = await getCustomerApi();

    await expect(deleteCustomer(4)).resolves.toBeUndefined();
    expect(sentRequest()).toEqual({ url: "/api/customers/4", method: "DELETE", body: undefined });
  });

  it("AK-09.2: gibt die Meldung bei einem Kunden mit Projekten weiter", async () => {
    respondWith({
      ok: false,
      status: 409,
      body: { error: { message: "Kunde hat noch Projekte und kann nicht gelöscht werden" } },
    });
    const { deleteCustomer } = await getCustomerApi();

    const error = await deleteCustomer(4).catch((caught) => caught);

    expect(error.status).toBe(409);
    expect(error.message).toBe("Kunde hat noch Projekte und kann nicht gelöscht werden");
  });
});

import { apiDelete, apiGet, apiPost, apiPut } from "./client.js";

const CUSTOMERS_PATH = "/customers";

/**
 * Kunde, wie ihn die API liefert.
 * Die Felder der anderen Art fehlen, zum Beispiel firstName bei einem Firmenkunden.
 *
 * @typedef {{
 *   id: number,
 *   type: "company" | "private",
 *   displayName: string,
 *   companyName?: string,
 *   contactPerson?: string,
 *   uidNumber?: string,
 *   firstName?: string,
 *   lastName?: string,
 *   street: string,
 *   zip: string,
 *   city: string,
 *   country: string,
 * }} Customer
 */

/**
 * Kundenliste des angemeldeten Benutzers (US-08).
 * Das Backend sortiert sie nach Anzeigename (AK-08.2) und zählt die Projekte (AK-08.1).
 * @returns {Promise<Array<Customer & { projectCount: number }>>}
 */
export async function listCustomers() {
  return apiGet(CUSTOMERS_PATH);
}

/**
 * Erfasst einen Firmen- oder Privatkunden (US-05, US-06).
 * @param {object} values Felder des Formulars mit type
 * @returns {Promise<Customer>}
 * @throws {ApiError} mit field, wenn ein Feld ungültig ist (NFR-03)
 */
export async function createCustomer(values) {
  return apiPost(CUSTOMERS_PATH, values);
}

/**
 * Ändert einen Kunden (US-07). Die Art bleibt gleich (AK-07.3).
 * @param {number} id Kunde
 * @param {object} values alle Felder des Formulars
 * @returns {Promise<Customer>}
 */
export async function updateCustomer(id, values) {
  return apiPut(`${CUSTOMERS_PATH}/${id}`, values);
}

/**
 * Löscht einen Kunden (US-09). Hat er Projekte, antwortet das Backend mit 409 (AK-09.2).
 * @param {number} id Kunde
 */
export async function deleteCustomer(id) {
  await apiDelete(`${CUSTOMERS_PATH}/${id}`);
}

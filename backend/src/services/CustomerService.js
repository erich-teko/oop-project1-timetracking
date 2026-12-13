import { createCustomer } from '../domain/customer/customerTypes.js';
import { SWITZERLAND } from '../domain/customer/Address.js';
import { BusinessRuleError } from '../domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../domain/errors/NotFoundError.js';

const NOT_FOUND_MESSAGE = 'Kunde nicht gefunden.';
const TYPE_CHANGE_MESSAGE = 'Die Art des Kunden lässt sich nicht ändern.';
const HAS_PROJECTS_MESSAGE = 'Kunde hat noch Projekte und kann nicht gelöscht werden';

/** Sortierung der Kundenliste nach Schweizer Regeln, ohne Gross- und Kleinschreibung (AK-08.2). */
const DISPLAY_NAME_COLLATOR = new Intl.Collator('de-CH', { sensitivity: 'base' });

/**
 * Anwendungsfälle rund um Kunden (US-05 bis US-09).
 *
 * Er erhält nur das Kunden-Repository und die Projektzahlen, nie das ganze Repositories-Objekt.
 * Jede Methode erhält die ID des angemeldeten Benutzers.
 * Ein Kunde eines anderen Benutzers ergibt "nicht gefunden" (FR-01, NFR-06).
 */
export class CustomerService {
  #customerRepository;
  #projectCounts;

  /**
   * @param {{
   *   customerRepository: import('../repositories/CustomerRepository.js').CustomerRepository,
   *   projectCounts: import('../repositories/ProjectCounts.js').ProjectCounts,
   * }} dependencies
   */
  constructor({ customerRepository, projectCounts }) {
    this.#customerRepository = customerRepository;
    this.#projectCounts = projectCounts;
  }

  /**
   * Kundenliste des Benutzers (US-08), alphabetisch nach Anzeigename (AK-08.2).
   * Bei gleichem Namen entscheidet die ID, damit die Reihenfolge immer gleich ist.
   *
   * @param {number} userId angemeldeter Benutzer
   * @returns {Promise<Array<{ customer: Customer, projectCount: number }>>} leer, wenn es noch keine Kunden gibt (AK-08.3)
   */
  async list(userId) {
    const customers = await this.#customerRepository.listByUser(userId);
    const counts = await this.#projectCounts.byCustomer(userId);

    const entries = customers.map((customer) => ({ customer, projectCount: countFor(counts, customer.id) }));
    entries.sort(byDisplayNameThenId);
    return entries;
  }

  /**
   * Erfasst einen Firmen- oder Privatkunden (US-05, US-06).
   * ID und Benutzer kommen nie aus den Eingaben (FR-01).
   * Fehlt das Land, gilt "Schweiz" (A-10). Ein leeres Land bleibt ein Fehler.
   *
   * @param {number} userId angemeldeter Benutzer
   * @param {object} values Eingaben des Formulars mit type
   * @returns {Promise<Customer>} der gespeicherte Kunde
   * @throws {ValidationError} wenn ein Feld ungültig ist. Dann wird nichts gespeichert.
   */
  async create(userId, values) {
    const customer = createCustomer({ ...withDefaultCountry(values), id: null, userId });
    return this.#customerRepository.create(customer);
  }

  /**
   * Ändert einen Kunden (US-07).
   * Ist ein Feld ungültig, wird nichts gespeichert und die bisherigen Daten bleiben (AK-07.2).
   * Alle Felder der Adresse sind Pflicht, auch das Land. Ein Standard gilt nur beim Erfassen (A-10).
   *
   * @param {number} userId angemeldeter Benutzer
   * @param {number} customerId zu ändernder Kunde
   * @param {object} values alle Felder des Formulars. type darf fehlen oder null sein.
   * @returns {Promise<Customer>} der gespeicherte Kunde
   * @throws {NotFoundError} wenn der Kunde fehlt oder einem anderen Benutzer gehört
   * @throws {BusinessRuleError} wenn values eine andere Art nennt (AK-07.3)
   * @throws {ValidationError} wenn ein Feld ungültig ist
   */
  async update(userId, customerId, values) {
    const existing = await this.#load(userId, customerId);
    if (namesOtherType(values, existing)) {
      throw new BusinessRuleError(TYPE_CHANGE_MESSAGE);
    }

    const saved = await this.#customerRepository.update(existing.withDetails(values));
    if (saved === null) {
      // Der Kunde wurde zwischen Laden und Speichern gelöscht.
      throw new NotFoundError(NOT_FOUND_MESSAGE);
    }
    return saved;
  }

  /**
   * Löscht einen Kunden ohne Projekte (US-09, FR-10).
   * Die Rückfrage vor dem Löschen (AK-09.1, AK-09.3) ist Sache des Frontends.
   *
   * @param {number} userId angemeldeter Benutzer
   * @param {number} customerId zu löschender Kunde
   * @throws {NotFoundError} wenn der Kunde fehlt oder einem anderen Benutzer gehört
   * @throws {BusinessRuleError} wenn der Kunde Projekte hat (AK-09.2)
   */
  async delete(userId, customerId) {
    await this.#load(userId, customerId);

    const counts = await this.#projectCounts.byCustomer(userId);
    if (countFor(counts, customerId) > 0) {
      throw new BusinessRuleError(HAS_PROJECTS_MESSAGE);
    }

    const deleted = await this.#customerRepository.delete(userId, customerId);
    if (!deleted) {
      throw new NotFoundError(NOT_FOUND_MESSAGE);
    }
  }

  async #load(userId, customerId) {
    const customer = await this.#customerRepository.findById(userId, customerId);
    if (customer === null) {
      throw new NotFoundError(NOT_FOUND_MESSAGE);
    }
    return customer;
  }
}

/**
 * A-10: Beim Erfassen gilt "Schweiz", wenn das Land fehlt.
 * Nur ein fehlendes Land wird ergänzt. Ein leeres Land prüft danach die Adresse und lehnt es ab.
 */
function withDefaultCountry(values) {
  if (values.country !== undefined) {
    return values;
  }
  return { ...values, country: SWITZERLAND };
}

/**
 * AK-07.3: true, wenn die Eingaben ausdrücklich eine andere Art nennen.
 * Fehlt type oder ist es null, bleibt die bisherige Art. Das ist keine Änderung.
 */
function namesOtherType(values, customer) {
  if (values.type === undefined || values.type === null) {
    return false;
  }
  return values.type !== customer.type;
}

/** @returns {number} Anzahl Projekte des Kunden, 0 wenn er in der Map fehlt */
function countFor(counts, customerId) {
  if (!counts.has(customerId)) {
    return 0;
  }
  return counts.get(customerId);
}

function byDisplayNameThenId(a, b) {
  const byName = DISPLAY_NAME_COLLATOR.compare(a.customer.displayName(), b.customer.displayName());
  if (byName !== 0) {
    return byName;
  }
  return a.customer.id - b.customer.id;
}

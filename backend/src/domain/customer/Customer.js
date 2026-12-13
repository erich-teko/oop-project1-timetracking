import { Address } from './Address.js';

/**
 * Kunde eines Benutzers (L3). Abstrakt: Es gibt nur Firmenkunden und Privatkunden.
 *
 * Jede Unterklasse prüft im Konstruktor zuerst ihre eigenen Felder, danach prüft diese Klasse die Adresse (FR-09).
 * Ein Objekt ist nach dem Konstruktor gültig. Ein Kunde ist unveränderlich.
 * Eine Änderung erzeugt mit withDetails() einen neuen Kunden derselben Klasse.
 *
 * Alle Konstruktoren nehmen dieselben flachen Werte, zum Beispiel
 * `{ id, userId, companyName, street, zip, city, country }`. Jede Klasse liest daraus nur ihre Felder.
 */
export class Customer {
  #id;
  #userId;
  #address;

  /**
   * @param {{ id?: number | null, userId: number, street: string, zip: string, city: string, country?: string }} values
   * @throws {ValidationError} wenn die Adresse ungültig ist
   */
  constructor({ id = null, userId, street, zip, city, country }) {
    if (new.target === Customer) {
      throw new TypeError('Customer ist abstrakt. Bitte CompanyCustomer oder PrivateCustomer verwenden.');
    }
    if (id !== null && !isPositiveInteger(id)) {
      throw new TypeError('Die ID eines Kunden muss eine positive ganze Zahl oder null sein.');
    }
    if (!isPositiveInteger(userId)) {
      throw new TypeError('Ein Kunde braucht die ID seines Benutzers (FR-01).');
    }

    this.#id = id;
    this.#userId = userId;
    this.#address = new Address({ street, zip, city, country });
  }

  /** @returns {number | null} null, solange der Kunde nicht gespeichert ist */
  get id() {
    return this.#id;
  }

  /** @returns {number} Benutzer, dem der Kunde gehört (FR-01) */
  get userId() {
    return this.#userId;
  }

  /** @returns {Address} */
  get address() {
    return this.#address;
  }

  /** @returns {string} Art des Kunden, zum Beispiel "company" */
  get type() {
    throw new Error(`${this.constructor.name} muss type umsetzen.`);
  }

  /** @returns {string} Name in der Kundenliste (AK-05.1, AK-06.1) */
  displayName() {
    throw new Error(`${this.constructor.name} muss displayName() umsetzen.`);
  }

  /** @returns {Record<string, string>} die Felder der Unterklasse, zum Beispiel `{ companyName, ... }` */
  details() {
    throw new Error(`${this.constructor.name} muss details() umsetzen.`);
  }

  /**
   * Erzeugt den geänderten Kunden (US-07). Dieser Kunde bleibt unverändert (AK-07.2).
   * ID, Benutzer und Klasse bleiben gleich. Eine andere Art in values hat keine Wirkung (AK-07.3).
   *
   * @param {object} values alle Felder des Formulars, flach
   * @returns {Customer} neuer Kunde derselben Klasse
   * @throws {ValidationError} wenn ein Feld ungültig ist
   */
  withDetails(values) {
    return new this.constructor({ ...values, id: this.#id, userId: this.#userId });
  }

  /**
   * Erzeugt denselben Kunden mit einer ID. Das Repository nutzt das beim Speichern.
   * @param {number} id
   * @returns {Customer}
   */
  withId(id) {
    return new this.constructor({ ...this.toValues(), id });
  }

  /**
   * Alle Werte flach, für Repository und API.
   * @returns {{ id: number | null, userId: number, type: string, street: string, zip: string, city: string, country: string }}
   *   und dazu die Felder aus details()
   */
  toValues() {
    return {
      id: this.#id,
      userId: this.#userId,
      type: this.type,
      ...this.details(),
      street: this.#address.street,
      zip: this.#address.zip,
      city: this.#address.city,
      country: this.#address.country,
    };
  }
}

function isPositiveInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

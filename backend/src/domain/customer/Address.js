import { ValidationError } from '../errors/ValidationError.js';
import { requiredText } from './textFields.js';

/** Land, das gilt, wenn keines angegeben ist (FR-09). */
export const DEFAULT_COUNTRY = 'Schweiz';

/** Eine Schweizer PLZ besteht aus genau 4 Ziffern (FR-09). */
const SWISS_ZIP_PATTERN = /^\d{4}$/;
const SWISS_ZIP_MESSAGE = 'PLZ muss 4 Ziffern haben';

const STREET = { field: 'street', message: 'Bitte eine Strasse eingeben.' };
const ZIP = { field: 'zip', message: 'Bitte eine PLZ eingeben.' };
const CITY = { field: 'city', message: 'Bitte einen Ort eingeben.' };
const COUNTRY = { field: 'country', message: 'Bitte ein Land eingeben.' };

/**
 * Adresse eines Kunden als Wertobjekt (L3). Unveränderlich, ein Objekt ist nach dem Konstruktor gültig.
 *
 * FR-09: Strasse, PLZ, Ort und Land sind Pflicht.
 * Fehlt das Land ganz, gilt "Schweiz". Ein leeres Land ist dagegen ein Fehler (Annahme A in #59).
 * Bei "Schweiz" hat die PLZ genau 4 Ziffern. Gross- und Kleinschreibung zählt dabei nicht (Annahme B in #59).
 */
export class Address {
  #street;
  #zip;
  #city;
  #country;

  /**
   * @param {{ street: string, zip: string, city: string, country?: string }} values
   * @throws {ValidationError} mit dem Feld des ersten Fehlers
   */
  constructor({ street, zip, city, country = DEFAULT_COUNTRY }) {
    this.#street = requiredText(street, STREET);
    this.#zip = requiredText(zip, ZIP);
    this.#city = requiredText(city, CITY);
    this.#country = requiredText(country, COUNTRY);

    if (isSwitzerland(this.#country) && !SWISS_ZIP_PATTERN.test(this.#zip)) {
      throw new ValidationError(SWISS_ZIP_MESSAGE, { field: ZIP.field });
    }
  }

  get street() {
    return this.#street;
  }

  get zip() {
    return this.#zip;
  }

  get city() {
    return this.#city;
  }

  get country() {
    return this.#country;
  }

  /**
   * @param {unknown} other
   * @returns {boolean} true, wenn other eine Adresse mit denselben Werten ist
   */
  equals(other) {
    if (!(other instanceof Address)) {
      return false;
    }
    return (
      this.#street === other.street &&
      this.#zip === other.zip &&
      this.#city === other.city &&
      this.#country === other.country
    );
  }
}

function isSwitzerland(country) {
  return country.toLowerCase() === DEFAULT_COUNTRY.toLowerCase();
}

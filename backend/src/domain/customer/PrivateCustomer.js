import { Customer } from './Customer.js';
import { requiredText } from './textFields.js';

const FIRST_NAME = { field: 'firstName', message: 'Bitte einen Vornamen eingeben.' };
const LAST_NAME = { field: 'lastName', message: 'Bitte einen Nachnamen eingeben.' };

/**
 * Privatperson als Kunde (US-06).
 * FR-08: Vorname, Nachname und Adresse sind Pflicht.
 */
export class PrivateCustomer extends Customer {
  /** Art in API und Datenbank. */
  static TYPE = 'private';

  #firstName;
  #lastName;

  /**
   * @param {{ firstName: string, lastName: string }} values und die Werte von Customer (id, userId, Adresse)
   * @throws {ValidationError} mit dem Feld des ersten Fehlers
   */
  constructor(values) {
    const firstName = requiredText(values.firstName, FIRST_NAME);
    const lastName = requiredText(values.lastName, LAST_NAME);
    super(values);

    this.#firstName = firstName;
    this.#lastName = lastName;
  }

  get type() {
    return PrivateCustomer.TYPE;
  }

  get firstName() {
    return this.#firstName;
  }

  get lastName() {
    return this.#lastName;
  }

  /** AK-06.1: Eine Privatperson erscheint als "Nachname Vorname", zum Beispiel "Meier Hans". */
  displayName() {
    return `${this.#lastName} ${this.#firstName}`;
  }

  details() {
    return {
      firstName: this.#firstName,
      lastName: this.#lastName,
    };
  }
}

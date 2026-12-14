import { Customer } from './Customer.js';
import { optionalText, requiredText } from './textFields.js';

const COMPANY_NAME = { field: 'companyName', message: 'Bitte einen Firmennamen eingeben.' };
const CONTACT_PERSON = { field: 'contactPerson', message: 'Bitte eine gültige Kontaktperson eingeben.' };
const UID_NUMBER = { field: 'uidNumber', message: 'Bitte eine gültige UID-Nummer eingeben.' };

/**
 * Firma als Kunde (US-05).
 * FR-07: Firmenname und Adresse sind Pflicht. Kontaktperson und UID-Nummer sind freiwillig.
 * Für die UID-Nummer gibt L2 kein Format vor. Darum wird sie nicht weiter geprüft.
 */
export class CompanyCustomer extends Customer {
  /** Art in API und Datenbank. */
  static TYPE = 'company';

  #companyName;
  #contactPerson;
  #uidNumber;

  /**
   * @param {{ companyName: string, contactPerson?: string, uidNumber?: string }} values
   *   und die Werte von Customer (id, userId, Adresse)
   * @throws {ValidationError} mit dem Feld des ersten Fehlers
   */
  constructor(values) {
    const companyName = requiredText(values.companyName, COMPANY_NAME);
    const contactPerson = optionalText(values.contactPerson, CONTACT_PERSON);
    const uidNumber = optionalText(values.uidNumber, UID_NUMBER);
    super(values);

    this.#companyName = companyName;
    this.#contactPerson = contactPerson;
    this.#uidNumber = uidNumber;
  }

  get type() {
    return CompanyCustomer.TYPE;
  }

  get companyName() {
    return this.#companyName;
  }

  /** @returns {string} "" wenn keine angegeben ist (AK-05.4) */
  get contactPerson() {
    return this.#contactPerson;
  }

  /** @returns {string} "" wenn keine angegeben ist (AK-05.4) */
  get uidNumber() {
    return this.#uidNumber;
  }

  /** AK-05.1: Eine Firma erscheint mit ihrem Firmennamen, zum Beispiel "Muster AG". */
  displayName() {
    return this.#companyName;
  }

  details() {
    return {
      companyName: this.#companyName,
      contactPerson: this.#contactPerson,
      uidNumber: this.#uidNumber,
    };
  }
}

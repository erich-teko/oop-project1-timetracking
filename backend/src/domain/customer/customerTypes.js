import { ValidationError } from '../errors/ValidationError.js';
import { CompanyCustomer } from './CompanyCustomer.js';
import { PrivateCustomer } from './PrivateCustomer.js';

/**
 * Klasse je Art des Kunden.
 * Eine neue Kundenart braucht nur eine neue Klasse und einen Eintrag hier, keine if- oder switch-Kette (Open/Closed).
 */
const CUSTOMER_CLASSES = new Map([
  [CompanyCustomer.TYPE, CompanyCustomer],
  [PrivateCustomer.TYPE, PrivateCustomer],
]);

/** Alle gültigen Arten, zum Beispiel für Tests und Prüfungen. */
export const CUSTOMER_TYPES = Object.freeze([...CUSTOMER_CLASSES.keys()]);

const TYPE_MESSAGE = 'Bitte Firma oder Privatperson wählen.';

/**
 * Erzeugt einen Kunden der passenden Klasse (US-05, US-06).
 * Service und Mapper verwenden diese Fabrik. So steht die Zuordnung nur an einem Ort.
 *
 * @param {{ type: string }} values Art und alle Felder, flach
 * @returns {import('./Customer.js').Customer}
 * @throws {ValidationError} wenn die Art unbekannt ist (Feld type) oder ein Feld ungültig ist
 */
export function createCustomer(values) {
  const CustomerClass = CUSTOMER_CLASSES.get(values.type);
  if (CustomerClass === undefined) {
    throw new ValidationError(TYPE_MESSAGE, { field: 'type' });
  }
  return new CustomerClass(values);
}

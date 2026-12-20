import { BusinessRuleError } from '../errors/BusinessRuleError.js';
import { ValidationError } from '../errors/ValidationError.js';

export const PROJECT_STATUS = Object.freeze({ ACTIVE: 'ACTIVE', CLOSED: 'CLOSED' });
const MAX_NAME_LENGTH = 80;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_TARGET_HOURS = 9999;

export class Project {
  #id;
  #userId;
  #customerId;
  #status;
  #details;

  constructor({ id = null, userId, customerId, name, description = '', targetHours, status = PROJECT_STATUS.ACTIVE }) {
    if (id !== null) validateId(id, 'Projekt');
    validateId(userId, 'Benutzer');
    if (!Number.isSafeInteger(customerId) || customerId < 1) {
      throw new ValidationError('Bitte einen Kunden auswählen.', { field: 'customerId' });
    }
    if (!Object.values(PROJECT_STATUS).includes(status)) throw new ValidationError('Ungültiger Projektstatus.');

    this.#id = id;
    this.#userId = userId;
    this.#customerId = customerId;
    this.#status = status;
    this.#details = validateDetails({ name, description, targetHours });
  }

  get id() { return this.#id; }
  get userId() { return this.#userId; }
  get customerId() { return this.#customerId; }
  get status() { return this.#status; }
  get name() { return this.#details.name; }
  get description() { return this.#details.description; }
  get targetHours() { return this.#details.targetHours; }

  isClosed() { return this.#status === PROJECT_STATUS.CLOSED; }

  assertCanRecordTime() {
    if (this.isClosed()) throw new BusinessRuleError('Auf abgeschlossene Projekte kann keine Zeit erfasst werden.');
  }

  assertCanChangeTimeEntries() {
    if (this.isClosed()) {
      throw new BusinessRuleError('Zeiten eines abgeschlossenen Projekts lassen sich nicht verändern.');
    }
  }

  update({ customerId = this.#customerId, name, description = '', targetHours }) {
    if (this.isClosed()) throw new BusinessRuleError('Abgeschlossene Projekte lassen sich nicht bearbeiten.');
    if (customerId !== this.#customerId) throw new BusinessRuleError('Der Kunde eines Projekts lässt sich nicht ändern.');
    this.#details = validateDetails({ name, description, targetHours });
  }

  /** FR-15: Ändert nur den Zustand. Das Repository prüft atomar; der Service wertet aus und meldet den Fehler. */
  close() {
    this.#status = PROJECT_STATUS.CLOSED;
  }
}

function validateId(id, label) {
  if (!Number.isSafeInteger(id) || id < 1) throw new ValidationError(`${label} ist ungültig.`);
}

function validateDetails({ name, description, targetHours }) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  if (cleanName.length < 1 || cleanName.length > MAX_NAME_LENGTH) {
    throw new ValidationError('Name: 1 bis 80 Zeichen', { field: 'name' });
  }
  if (typeof description !== 'string' || description.length > MAX_DESCRIPTION_LENGTH) {
    throw new ValidationError('Auftragsbeschreibung: höchstens 2000 Zeichen', { field: 'description' });
  }
  if (!Number.isInteger(targetHours) || targetHours < 1 || targetHours > MAX_TARGET_HOURS) {
    throw new ValidationError('Zielstunden: ganze Zahl von 1 bis 9999', { field: 'targetHours' });
  }
  return { name: cleanName, description, targetHours };
}

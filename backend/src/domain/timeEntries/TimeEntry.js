import { BusinessRuleError } from '../errors/BusinessRuleError.js';
import { ValidationError } from '../errors/ValidationError.js';
import { TimeRange } from './TimeRange.js';

const MAX_DESCRIPTION_LENGTH = 200;

export class TimeEntry {
  #id;
  #userId;
  #projectId;
  #description;
  #range;

  constructor({ id = null, userId, projectId, description, range }) {
    if (id !== null) validateId(id, 'id');
    validateId(userId, 'userId');
    validateId(projectId, 'projectId');
    const cleanDescription = typeof description === 'string' ? description.trim() : '';
    if (!cleanDescription || cleanDescription.length > MAX_DESCRIPTION_LENGTH) {
      throw new ValidationError('Beschreibung: 1 bis 200 Zeichen', { field: 'description' });
    }
    if (!(range instanceof TimeRange)) throw new ValidationError('Bitte eine gültige Zeitspanne angeben.', { field: 'range' });
    this.#id = id;
    this.#userId = userId;
    this.#projectId = projectId;
    this.#description = cleanDescription;
    this.#range = range;
  }

  static start(userId, project, description, now) {
    if (!project || project.userId !== userId || project.id === null) {
      throw new ValidationError('Bitte ein gültiges Projekt auswählen.', { field: 'projectId' });
    }
    if (project.isClosed()) throw new BusinessRuleError('Auf abgeschlossene Projekte kann keine Zeit erfasst werden.');
    return new TimeEntry({ userId, projectId: project.id, description, range: new TimeRange(now) });
  }

  get id() { return this.#id; }
  get userId() { return this.#userId; }
  get projectId() { return this.#projectId; }
  get description() { return this.#description; }
  get range() { return this.#range; }

  isOpen() { return this.#range.isOpen(); }

  isEmpty(now) { return this.#range.durationMinutes(now) === 0; }

  stop(now) {
    if (!this.isOpen()) throw new BusinessRuleError('Dieser Zeiteintrag wurde bereits gestoppt.');
    this.#range = new TimeRange(this.#range.start, now);
  }
}

function validateId(value, field) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new ValidationError('Bitte eine gültige ID angeben.', { field });
  }
}

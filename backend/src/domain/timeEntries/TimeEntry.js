import { BusinessRuleError } from '../errors/BusinessRuleError.js';
import { ValidationError } from '../errors/ValidationError.js';
import { TimeRange } from './TimeRange.js';
import { formatCalendarDate, isSameCalendarDay } from './timeEntryCalendar.js';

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
    project.assertCanRecordTime();
    return new TimeEntry({ userId, projectId: project.id, description, range: new TimeRange(now) });
  }

  static assertNoOtherOpenEntry(entry, hasOtherOpenEntry) {
    if (entry.isOpen() && hasOtherOpenEntry) {
      throw new BusinessRuleError('Bitte zuerst die laufende Zeit stoppen');
    }
  }

  get id() { return this.#id; }
  get userId() { return this.#userId; }
  get projectId() { return this.#projectId; }
  get description() { return this.#description; }
  get range() { return this.#range; }

  isOpen() { return this.#range.isOpen(); }

  /**
   * Derselbe Eintrag mit einer anderen Zeitspanne, zum Beispiel gekürzt (Fall A und C).
   * Der Eintrag selbst bleibt unverändert.
   * @param {TimeRange} range
   * @returns {TimeEntry}
   */
  copyWithRange(range) {
    return new TimeEntry({ ...this.#fields(), id: this.#id, range });
  }

  /**
   * Ein neuer Eintrag mit demselben Projekt und derselben Beschreibung (Fall D).
   * @param {TimeRange} range
   * @returns {TimeEntry} ohne ID, bis das Repository ihn speichert
   */
  newEntryWithRange(range) {
    return new TimeEntry({ ...this.#fields(), range });
  }

  #fields() {
    return { userId: this.#userId, projectId: this.#projectId, description: this.#description };
  }

  isEmpty(now) { return this.#range.durationMinutes(now) === 0; }

  /**
   * Läuft diese Zeit seit einem früheren Tag? Dann muss der Benutzer sie zuerst
   * korrekt abschliessen (FR-21). Die Startseite weist darauf hin (US-19).
   *
   * @param {Date} now aktuelle Zeit
   * @returns {boolean} false bei einem gestoppten Eintrag
   */
  isOpenSinceEarlierDay(now) {
    if (!this.isOpen()) {
      return false;
    }
    return this.#range.start < now && !isSameCalendarDay(this.#range.start, now);
  }

  /**
   * A-20: Eine laufende Zeit hat schon begonnen. Ein Eintrag mit Ende darf in der Zukunft liegen.
   * @param {Date} now aktuelle Zeit
   * @throws {ValidationError} wenn der Beginn einer laufenden Zeit in der Zukunft liegt
   */
  assertOpenEntryHasStarted(now) {
    if (this.isOpen() && this.#range.start > now) {
      throw new ValidationError('Der Beginn einer laufenden Zeit darf nicht in der Zukunft liegen.', { field: 'start' });
    }
  }

  stop(now) {
    if (!this.isOpen()) throw new BusinessRuleError('Dieser Zeiteintrag wurde bereits gestoppt.');
    this.#range = new TimeRange(this.#range.start, now);
  }

  stopForNewEntry(nextEntry) {
    if (!this.isOpen()) throw new BusinessRuleError('Dieser Zeiteintrag wurde bereits gestoppt.');
    if (!this.#range.isOnSameCalendarDay(nextEntry.range)) {
      const startDate = formatCalendarDate(this.#range.start);
      throw new BusinessRuleError(`Bitte zuerst die offene Zeit vom ${startDate} abschliessen`);
    }
    if (nextEntry.range.start < this.#range.start) {
      throw new ValidationError('Ende muss nach dem Beginn liegen', { field: 'end' });
    }
    if (this.isEmpty(nextEntry.range.start)) return false;
    this.stop(nextEntry.range.start);
    return true;
  }
}

function validateId(value, field) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new ValidationError('Bitte eine gültige ID angeben.', { field });
  }
}

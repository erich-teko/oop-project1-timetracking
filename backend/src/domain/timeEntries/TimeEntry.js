import { BusinessRuleError } from '../errors/BusinessRuleError.js';
import { ValidationError } from '../errors/ValidationError.js';
import { TimeRange } from './TimeRange.js';
import { formatCalendarDate, formatLocalTime, isSameCalendarDay } from './timeEntryCalendar.js';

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

  /**
   * A-24: Beim Starten müssen alle anderen Einträge schon beendet sein. Sonst würde die laufende Zeit
   * in einen Eintrag hineinlaufen, der im Voraus erfasst ist. Eine laufende Zeit behandelt FR-20.
   * @param {TimeEntry[]} others andere Einträge des Benutzers
   * @throws {BusinessRuleError} wenn ein Eintrag erst nach dem Beginn dieser Zeit endet
   */
  assertStartsAfterAll(others) {
    const blocking = others.find((other) => other.#endsAfter(this.#range.start));
    if (blocking === undefined) return;
    const { end } = blocking.range;
    throw new BusinessRuleError(
      `Ein anderer Eintrag endet erst am ${formatCalendarDate(end)} um ${formatLocalTime(end)}. Bitte zuerst diesen Eintrag anpassen`,
    );
  }

  /** Eine laufende Zeit hat noch kein Ende und zählt hier nicht. */
  #endsAfter(moment) {
    return !this.isOpen() && this.#range.end > moment;
  }

  stop(now) {
    this.#assertOpen();
    this.#range = new TimeRange(this.#range.start, now);
  }

  /**
   * Beendet die laufende Zeit (US-15). Unter einer Minute bleibt sie unverändert offen
   * und der Aufrufer verwirft sie (FR-19).
   * @param {Date} now aktuelle Zeit
   * @returns {boolean} true: gestoppt und zu speichern, false: zu verwerfen
   * @throws {BusinessRuleError} wenn der Eintrag schon gestoppt ist
   * @throws {ValidationError} wenn now vor dem Beginn liegt oder die Zeit über 24 Stunden dauert (FR-23)
   */
  stopOrDiscard(now) {
    this.#assertOpen();
    if (now < this.#range.start) {
      throw new ValidationError('Ende muss nach dem Beginn liegen', { field: 'end' });
    }
    if (this.isEmpty(now)) return false;
    this.stop(now);
    return true;
  }

  /**
   * Beendet die laufende Zeit, weil eine neue startet (US-14, FR-20).
   * @param {TimeEntry} nextEntry die neue Zeit. Ihr Beginn ist das Ende der laufenden.
   * @returns {boolean} true: gestoppt und zu speichern, false: zu verwerfen (FR-19)
   * @throws {BusinessRuleError} wenn die laufende Zeit von einem früheren Tag stammt (FR-21)
   */
  stopForNewEntry(nextEntry) {
    this.#assertOpen();
    if (!this.#range.isOnSameCalendarDay(nextEntry.range)) {
      const startDate = formatCalendarDate(this.#range.start);
      throw new BusinessRuleError(`Bitte zuerst die offene Zeit vom ${startDate} abschliessen`);
    }
    return this.stopOrDiscard(nextEntry.range.start);
  }

  /**
   * A-26: Schützt eine gestoppte Zeit. Ein Formular, das sie noch für laufend hält, darf sie nicht wieder öffnen.
   * @throws {BusinessRuleError} mit dem Ende, wenn die Zeit inzwischen gestoppt ist
   */
  assertStillRunning() {
    if (this.isOpen()) return;
    const { end } = this.#range;
    throw new BusinessRuleError(
      `Die Zeit wurde inzwischen gestoppt. Bitte als Ende ${formatCalendarDate(end)} ${formatLocalTime(end)} eintragen oder das Formular neu öffnen`,
    );
  }

  #assertOpen() {
    if (!this.isOpen()) throw new BusinessRuleError('Dieser Zeiteintrag wurde bereits gestoppt.');
  }
}

function validateId(value, field) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new ValidationError('Bitte eine gültige ID angeben.', { field });
  }
}

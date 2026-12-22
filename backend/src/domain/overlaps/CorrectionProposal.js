import { BusinessRuleError } from '../errors/BusinessRuleError.js';
import { TimeEntry } from '../timeEntries/TimeEntry.js';
import { formatLocalTime } from '../timeEntries/timeEntryCalendar.js';
import { createCorrection } from './correctionTypes.js';
import { CorrectionText } from './CorrectionText.js';
import { EntryChangeSet } from './EntryChangeSet.js';
import { rangeFingerprint } from './rangeFingerprint.js';
import { Span } from './Span.js';

const FINGERPRINT_SEPARATOR = ';';

/**
 * Korrekturvorschlag: die Liste der Korrekturen, die alle Überschneidungen
 * mit der bearbeiteten Zeit auflösen (US-20). Ausgangspunkt ist immer die bearbeitete Zeit.
 * Sie bleibt unverändert, angepasst werden nur die anderen Einträge (FR-31).
 *
 * Der Vorschlag ändert selbst nichts. Erst nach der Bestätigung (FR-32) liefert er
 * einen Änderungssatz, den das Repository ganz oder gar nicht speichert (FR-33).
 */
export class CorrectionProposal {
  #edited;
  #actions;

  /**
   * @param {import('../timeEntries/TimeEntry.js').TimeEntry} edited
   * @param {import('./CorrectionAction.js').CorrectionAction[]} actions
   */
  constructor(edited, actions) {
    this.#edited = edited;
    this.#actions = Object.freeze([...actions]);
  }

  /**
   * Prüft die bearbeitete Zeit gegen alle anderen Einträge des Benutzers über alle Projekte (FR-30).
   *
   * @param {object} input
   * @param {import('../timeEntries/TimeEntry.js').TimeEntry} input.edited die bearbeitete Zeit, neu oder bestehend
   * @param {import('../timeEntries/TimeEntry.js').TimeEntry[]} input.others die anderen Einträge des Benutzers
   * @param {Date} input.now aktuelle Zeit, aus der Clock (FR-29)
   * @param {Iterable<number>} [input.closedProjectIds] IDs der abgeschlossenen Projekte (FR-34)
   * @returns {CorrectionProposal}
   * @throws {BusinessRuleError} bei einem Verstoss gegen FR-20, FR-22 oder FR-34. Dann gibt es keinen Vorschlag.
   */
  static create({ edited, others, now, closedProjectIds = [] }) {
    if (!(now instanceof Date)) throw new TypeError('now muss die aktuelle Zeit sein.');
    const candidates = others.filter((other) => isOtherEntryOfSameUser(other, edited));
    // FR-20 zuerst: Zwei laufende Zeiten lassen sich nicht mit einer Korrektur auflösen (A-21).
    TimeEntry.assertNoOtherOpenEntry(edited, candidates.some((other) => other.isOpen()));
    assertNotLaterThanOpenEntry(edited, candidates);

    const editedSpan = Span.of(edited.range, now);
    const overlapping = candidates
      .filter((other) => Span.of(other.range, now).overlaps(editedSpan))
      .sort(byStart);
    assertNoClosedProject(overlapping, new Set(closedProjectIds), editedSpan);

    assertNothingEndsLaterWhenOpen(edited, candidates, now);

    return new CorrectionProposal(edited, overlapping.map((other) => createCorrection(other, editedSpan, now)));
  }

  get edited() { return this.#edited; }

  /** @returns {import('./CorrectionAction.js').CorrectionAction[]} */
  get actions() { return [...this.#actions]; }

  /** AK-20.5: Ohne Überschneidung wird die bearbeitete Zeit direkt gespeichert. */
  isEmpty() { return this.#actions.length === 0; }

  /** @returns {string[]} die Korrekturen in Worten, zum Beispiel für den Bestätigungsdialog */
  descriptions() { return this.#actions.map((action) => action.describe()); }

  /**
   * Fingerabdruck der bearbeiteten Zeit und aller Korrekturen. Der Benutzer bestätigt ihn mit "Übernehmen".
   * Er gilt darum nur für genau diese bearbeitete Zeit (FR-32).
   * @returns {string} leer, wenn es nichts zu korrigieren gibt
   */
  fingerprint() {
    if (this.isEmpty()) return '';
    const corrections = this.#actions.map((action) => action.fingerprint());
    return [rangeFingerprint(this.#edited.range), ...corrections].join(FINGERPRINT_SEPARATOR);
  }

  /**
   * AK-21.4: Stimmt der Vorschlag noch mit dem bestätigten überein?
   * Sonst hat sich die bearbeitete Zeit oder ein anderer Eintrag geändert, und der Benutzer sieht den neuen Vorschlag.
   * @param {string} confirmedFingerprint
   */
  matches(confirmedFingerprint) {
    return this.fingerprint() === confirmedFingerprint;
  }

  /**
   * Alle Änderungen nach "Übernehmen": die bearbeitete Zeit selbst und die Korrekturen (AK-21.1).
   * @returns {EntryChangeSet}
   */
  toChangeSet() {
    const changeSet = new EntryChangeSet(this.#edited);
    this.#actions.forEach((action) => action.applyTo(changeSet));
    return changeSet;
  }
}

/** AK-20.9: Einträge anderer Benutzer zählen nicht. Ein bestehender Eintrag zählt nicht gegen sich selbst. */
function isOtherEntryOfSameUser(other, edited) {
  const isSelf = edited.id !== null && other.id === edited.id;
  return other.userId === edited.userId && !isSelf;
}

/** FR-22 / AK-20.10: Kein Eintrag darf später beginnen als ein offener Eintrag. */
function assertNotLaterThanOpenEntry(edited, candidates) {
  const open = candidates.find((other) => other.isOpen());
  if (open && edited.range.start > open.range.start) {
    throw laterThanOpenEntryError(open);
  }
}

/**
 * FR-22 / A-21: Läuft die bearbeitete Zeit selbst, darf kein anderer Eintrag nach "jetzt" enden.
 * Ein solcher Eintrag würde auch nach den Korrekturen später beginnen, oder die laufende Zeit liefe in ihn hinein.
 * Das gilt auch, wenn sie erst in dieser Minute beginnt und darum noch nichts überschneidet (FR-19).
 * Die Meldung nennt den frühesten dieser Einträge.
 */
function assertNothingEndsLaterWhenOpen(edited, candidates, now) {
  if (!edited.isOpen()) return;
  const [blocking] = candidates.filter((other) => other.range.endAt(now) > now).sort(byStart);
  if (blocking === undefined) return;

  const { start, end } = blocking.range;
  const text = new CorrectionText(edited.range.start, [start, end]).range(blocking.range);
  throw new BusinessRuleError(`Die Zeit braucht ein Ende, weil der Eintrag ${text} in der Zukunft endet.`);
}

function laterThanOpenEntryError(open) {
  const since = formatLocalTime(open.range.start);
  return new BusinessRuleError(`Es läuft eine Zeit seit ${since}. Ein Eintrag darf nicht später beginnen`);
}

/** FR-34 / AK-22.1: Ein Eintrag eines abgeschlossenen Projekts darf nicht korrigiert werden. */
function assertNoClosedProject(overlapping, closedProjectIds, editedSpan) {
  const locked = overlapping.find((other) => closedProjectIds.has(other.projectId));
  if (locked) {
    const { start, end } = locked.range;
    const text = new CorrectionText(editedSpan.start, [start, end]).range(locked.range);
    throw new BusinessRuleError(`Der Eintrag ${text} gehört zu einem abgeschlossenen Projekt und lässt sich nicht ändern.`);
  }
}

function byStart(first, second) {
  return first.range.start - second.range.start || first.id - second.id;
}

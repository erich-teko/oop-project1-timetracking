import { describe, expect, it } from 'vitest';
import { TimeEntry } from '../../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../../src/domain/timeEntries/TimeRange.js';
import { Project, PROJECT_STATUS } from '../../../src/domain/projects/Project.js';
import { BusinessRuleError } from '../../../src/domain/errors/BusinessRuleError.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';
import { FixedClock } from '../../support/FixedClock.js';
import { captureError } from '../../support/captureError.js';

const project = () => new Project({ id: 1, userId: 1, customerId: 1, name: 'Website', targetHours: 40 });

describe('TimeEntry (#78)', () => {
  it('#78: verlangt gültige Benutzer-, Projekt- und Zeitspannenwerte', () => {
    const range = new TimeRange(new Date('2026-12-08T10:00:00+01:00'));
    const valid = { userId: 1, projectId: 1, description: 'Umsetzung', range };
    expect(() => new TimeEntry({ ...valid, userId: 0 })).toThrow(ValidationError);
    expect(() => new TimeEntry({ ...valid, projectId: 0 })).toThrow(ValidationError);
    expect(() => new TimeEntry({ ...valid, range: {} })).toThrow(ValidationError);
  });

  it('FR-18 / FR-23: startet und stoppt mit der vorgegebenen Zeit', () => {
    const clock = new FixedClock('2026-12-08T10:00:15+01:00');
    const entry = TimeEntry.start(1, project(), 'Umsetzung', clock.now());
    expect(entry.isOpen()).toBe(true);
    expect(entry.isEmpty(clock.now())).toBe(true);
    clock.setTo('2026-12-08T10:06:30+01:00');
    entry.stop(clock.now());
    expect(entry.isOpen()).toBe(false);
    expect(entry.range.durationMinutes()).toBe(6);
    expect(() => entry.stop(clock.now())).toThrow('bereits gestoppt');
  });

  it('FR-19: erkennt eine Zeit unter einer Minute als leer', () => {
    const clock = new FixedClock('2026-12-08T10:00:15+01:00');
    const entry = TimeEntry.start(1, project(), 'Umsetzung', clock.now());
    expect(entry.isEmpty(clock.now())).toBe(true);
  });

  it('FR-20: verwirft keine laufende Zeit, wenn die neue Zeit früher beginnt', () => {
    const running = TimeEntry.start(1, project(), 'Laufend', new Date('2026-12-08T10:00:00+01:00'));
    const earlier = TimeEntry.start(1, project(), 'Früher', new Date('2026-12-08T09:59:00+01:00'));

    expect(() => running.stopForNewEntry(earlier)).toThrow('Ende muss nach dem Beginn liegen');
    expect(running.isOpen()).toBe(true);
  });

  it('FR-16: verbietet neue Zeiten auf abgeschlossenen Projekten', () => {
    const closed = new Project({
      id: 1, userId: 1, customerId: 1, name: 'Website', targetHours: 40, status: PROJECT_STATUS.CLOSED,
    });
    expect(() => TimeEntry.start(1, closed, 'Umsetzung', new Date('2026-12-08T10:00+01:00'))).toThrow('abgeschlossene Projekte');
  });

  it.each(['', '   ', 'a'.repeat(201)])('FR-25: verwirft ungültige Beschreibung %s', (description) => {
    const range = new TimeRange(new Date('2026-12-08T10:00+01:00'));
    expect(() => new TimeEntry({ userId: 1, projectId: 1, description, range })).toThrow('1 bis 200 Zeichen');
  });

  it('NFR-06: startet keinen Eintrag auf dem Projekt eines anderen Benutzers', () => {
    expect(() => TimeEntry.start(2, project(), 'Umsetzung', new Date('2026-12-08T10:00+01:00'))).toThrow('gültiges Projekt');
  });
  it('FR-31 / AK-21.5: kopiert einen Eintrag mit neuer Zeitspanne, mit oder ohne ID', () => {
    const range = new TimeRange(new Date('2026-11-23T08:00+01:00'), new Date('2026-11-23T12:00+01:00'));
    const entry = new TimeEntry({ id: 7, userId: 1, projectId: 3, description: 'Umsetzung', range });
    const shorter = new TimeRange(new Date('2026-11-23T08:00+01:00'), new Date('2026-11-23T09:00+01:00'));
    const rest = new TimeRange(new Date('2026-11-23T10:00+01:00'), new Date('2026-11-23T12:00+01:00'));

    const copy = entry.copyWithRange(shorter);
    const part = entry.newEntryWithRange(rest);

    expect([copy.id, copy.userId, copy.projectId, copy.description]).toEqual([7, 1, 3, 'Umsetzung']);
    expect(copy.range).toBe(shorter);
    expect([part.id, part.userId, part.projectId, part.description]).toEqual([null, 1, 3, 'Umsetzung']);
    expect(part.range).toBe(rest);
    expect(entry.range).toBe(range);
  });
});

describe('TimeEntry.isOpenSinceEarlierDay (#75)', () => {
  const startAt = (value) => TimeEntry.start(1, project(), 'Umsetzung', new Date(value));

  it('AK-19.1 / FR-21: Gegeben eine Zeit läuft seit dem 22.11.2026 17:00, dann ist sie am 23.11. offen seit einem früheren Tag', () => {
    const entry = startAt('2026-11-22T17:00+01:00');

    expect(entry.isOpenSinceEarlierDay(new Date('2026-11-23T08:00+01:00'))).toBe(true);
  });

  it('FR-21: Gegeben eine Zeit läuft seit heute 08:00, dann ist sie nicht von einem früheren Tag', () => {
    const entry = startAt('2026-11-23T08:00+01:00');

    expect(entry.isOpenSinceEarlierDay(new Date('2026-11-23T23:59+01:00'))).toBe(false);
  });

  it('FR-21 / FR-26: Gegeben eine Zeit seit 23:30 Ortszeit, dann zählt erst ab 00:00 Ortszeit der nächste Tag', () => {
    const entry = startAt('2026-11-22T23:30+01:00');

    expect(entry.isOpenSinceEarlierDay(new Date('2026-11-22T23:59+01:00'))).toBe(false);
    expect(entry.isOpenSinceEarlierDay(new Date('2026-11-23T00:00+01:00'))).toBe(true);
  });

  it('AK-19.3: Gegeben die offene Zeit ist abgeschlossen, dann gilt sie nicht mehr als offen', () => {
    const entry = startAt('2026-11-22T17:00+01:00');

    entry.stop(new Date('2026-11-22T18:00+01:00'));

    expect(entry.isOpenSinceEarlierDay(new Date('2026-11-23T08:00+01:00'))).toBe(false);
  });
});

describe('TimeEntry.assertOpenEntryHasStarted (A-20)', () => {
  const entryWith = (start, end = null) => new TimeEntry({
    userId: 1, projectId: 1, description: 'Umsetzung', range: new TimeRange(new Date(start), end),
  });
  const now = new Date('2026-11-23T11:00:30+01:00');

  it('A-20: lehnt eine laufende Zeit ab, die erst in der Zukunft beginnt', () => {
    const entry = entryWith('2026-11-23T11:01+01:00');
    expect(() => entry.assertOpenEntryHasStarted(now)).toThrow(ValidationError);
    expect(() => entry.assertOpenEntryHasStarted(now)).toThrow('Der Beginn einer laufenden Zeit darf nicht in der Zukunft liegen.');
  });

  it('A-20: erlaubt eine laufende Zeit, die in dieser Minute oder früher beginnt', () => {
    expect(() => entryWith('2026-11-23T11:00+01:00').assertOpenEntryHasStarted(now)).not.toThrow();
    expect(() => entryWith('2026-11-23T10:00+01:00').assertOpenEntryHasStarted(now)).not.toThrow();
  });

  it('A-20: erlaubt einen Eintrag mit Ende in der Zukunft', () => {
    const planned = entryWith('2026-11-23T13:00+01:00', new Date('2026-11-23T14:00+01:00'));
    expect(() => planned.assertOpenEntryHasStarted(now)).not.toThrow();
  });
});

/** Projekt "Website" (ID 1) und "Hosting" (ID 2), wie in L2. */
const WEBSITE = project();
const HOSTING = new Project({ id: 2, userId: 1, customerId: 1, name: 'Hosting', targetHours: 40 });
const start = (selected, value) => TimeEntry.start(1, selected, 'Analyse', new Date(value));

describe('TimeEntry.start (#61, US-14)', () => {
  it('AK-14.1 / FR-18: Wenn ich um 08:00:40 starte, dann läuft eine Zeit mit Beginn 08:00', () => {
    const entry = start(WEBSITE, '2026-11-23T08:00:40+01:00');

    expect(entry.isOpen()).toBe(true);
    expect(entry.range.start).toEqual(new Date('2026-11-23T08:00:00+01:00'));
    expect([entry.projectId, entry.description]).toEqual([1, 'Analyse']);
  });

  it('AK-14.4 / FR-25: Wenn ich ohne Beschreibung starte, dann ist das Feld Beschreibung als Fehler markiert', () => {
    const error = captureError(() => TimeEntry.start(1, WEBSITE, '  ', new Date('2026-11-23T08:00+01:00')));

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('description');
  });
});

describe('TimeEntry.stopForNewEntry (#61, US-14)', () => {
  it('AK-14.2 / FR-20: Gegeben Website läuft seit 08:00, wenn Hosting um 10:15:30 startet, dann endet Website um 10:15', () => {
    const website = start(WEBSITE, '2026-11-23T08:00+01:00');
    const hosting = start(HOSTING, '2026-11-23T10:15:30+01:00');

    expect(website.stopForNewEntry(hosting)).toBe(true);

    expect(website.range.end).toEqual(new Date('2026-11-23T10:15:00+01:00'));
    expect(website.range.end).toEqual(hosting.range.start);
    expect(hosting.isOpen()).toBe(true);
  });

  it('AK-14.3 / FR-21: Gegeben eine Zeit läuft seit Sonntag, dann verhindert sie am Montag den Start', () => {
    const forgotten = start(WEBSITE, '2026-11-22T17:00+01:00');
    const monday = start(HOSTING, '2026-11-23T08:00+01:00');

    expect(() => forgotten.stopForNewEntry(monday))
      .toThrow('Bitte zuerst die offene Zeit vom 22.11.2026 abschliessen');
    expect(forgotten.isOpen()).toBe(true);
  });

  it('AK-14.5 / FR-19: Gegeben eine Zeit läuft seit 10:15:10, wenn um 10:15:50 eine neue startet, dann ist sie zu verwerfen', () => {
    const running = start(WEBSITE, '2026-11-23T10:15:10+01:00');
    const next = start(HOSTING, '2026-11-23T10:15:50+01:00');

    expect(running.stopForNewEntry(next)).toBe(false);
    expect(next.range.start).toEqual(new Date('2026-11-23T10:15:00+01:00'));
  });
});

describe('TimeEntry.stopOrDiscard (#61, US-15)', () => {
  it('AK-15.1 / FR-18: Gegeben eine Zeit läuft seit 08:00, wenn ich um 09:30:59 stoppe, dann ist das Ende 09:30 und die Dauer 1:30', () => {
    const entry = start(WEBSITE, '2026-11-23T08:00+01:00');

    expect(entry.stopOrDiscard(new Date('2026-11-23T09:30:59+01:00'))).toBe(true);

    expect(entry.range.end).toEqual(new Date('2026-11-23T09:30:00+01:00'));
    expect(entry.range.durationMinutes()).toBe(90);
  });

  it('AK-15.2 / FR-19: Gegeben eine Zeit läuft seit 08:00:40, wenn ich um 08:00:59 stoppe, dann ist sie zu verwerfen', () => {
    const entry = start(WEBSITE, '2026-11-23T08:00:40+01:00');

    expect(entry.stopOrDiscard(new Date('2026-11-23T08:00:59+01:00'))).toBe(false);
    expect(entry.isOpen()).toBe(true);
  });

  it('FR-19: speichert ab der nächsten vollen Minute, auch wenn nur Sekunden vergangen sind', () => {
    const entry = start(WEBSITE, '2026-11-23T08:00:59+01:00');

    expect(entry.stopOrDiscard(new Date('2026-11-23T08:01:00+01:00'))).toBe(true);
    expect(entry.range.durationMinutes()).toBe(1);
  });

  it('FR-24: stoppt eine Zeit über Mitternacht', () => {
    const entry = start(WEBSITE, '2026-11-23T22:00+01:00');

    expect(entry.stopOrDiscard(new Date('2026-11-24T02:00+01:00'))).toBe(true);
    expect(entry.range.durationMinutes()).toBe(240);
  });

  it('FR-26: zählt bei der Umstellung auf Sommerzeit nur die wirklich vergangenen Minuten', () => {
    const entry = start(WEBSITE, '2026-03-29T01:30+01:00');

    entry.stopOrDiscard(new Date('2026-03-29T03:30+02:00'));

    expect(entry.range.durationMinutes()).toBe(60);
  });

  it('FR-23: stoppt nach genau 24 Stunden, danach nicht mehr', () => {
    const exact = start(WEBSITE, '2026-11-22T17:00+01:00');
    const tooLong = start(WEBSITE, '2026-11-22T17:00+01:00');

    expect(exact.stopOrDiscard(new Date('2026-11-23T17:00:59+01:00'))).toBe(true);
    expect(() => tooLong.stopOrDiscard(new Date('2026-11-23T17:01+01:00')))
      .toThrow('Ein Eintrag darf höchstens 24 Stunden dauern');
    expect(tooLong.isOpen()).toBe(true);
  });

  it('FR-23: verwirft keine Zeit, deren Beginn nach dem Stoppen liegt', () => {
    const entry = start(WEBSITE, '2026-11-23T08:00+01:00');

    expect(() => entry.stopOrDiscard(new Date('2026-11-23T07:59+01:00'))).toThrow('Ende muss nach dem Beginn liegen');
    expect(entry.isOpen()).toBe(true);
  });

  it('US-15: lehnt eine schon gestoppte Zeit ab', () => {
    const entry = start(WEBSITE, '2026-11-23T08:00+01:00');
    entry.stopOrDiscard(new Date('2026-11-23T09:00+01:00'));

    expect(() => entry.stopOrDiscard(new Date('2026-11-23T10:00+01:00'))).toThrow('bereits gestoppt');
    expect(entry.range.durationMinutes()).toBe(60);
  });
});

describe('TimeEntry.assertStartsAfterAll (#61, US-14, A-24)', () => {
  const entryBetween = (from, to) => new TimeEntry({
    userId: 1, projectId: 1, description: 'Geplant', range: new TimeRange(new Date(from), new Date(to)),
  });
  const planned = entryBetween('2026-11-23T14:00+01:00', '2026-11-23T15:00+01:00');
  const MESSAGE = 'Ein anderer Eintrag endet erst am 23.11.2026 um 15:00. Bitte zuerst diesen Eintrag anpassen';

  it.each([
    ['vor dem Eintrag', '13:30'],
    ['während des Eintrags', '14:30'],
    ['in der letzten Minute', '14:59:59'],
  ])('A-24: Gegeben der Eintrag 14:00–15:00, wenn ich %s starte, dann lehnt das System ab', (when, clockTime) => {
    const entry = start(WEBSITE, `2026-11-23T${clockTime}+01:00`);

    const error = captureError(() => entry.assertStartsAfterAll([planned]));

    expect(error).toBeInstanceOf(BusinessRuleError);
    expect(error.message).toBe(MESSAGE);
  });

  it('A-24 / FR-28: erlaubt den Start in der Minute, in der der andere Eintrag endet', () => {
    expect(() => start(WEBSITE, '2026-11-23T15:00:40+01:00').assertStartsAfterAll([planned])).not.toThrow();
  });

  it('A-24 / FR-20: beachtet eine laufende Zeit nicht', () => {
    const running = start(HOSTING, '2026-11-23T08:00+01:00');

    expect(() => start(WEBSITE, '2026-11-23T10:15+01:00').assertStartsAfterAll([running])).not.toThrow();
    expect(() => start(WEBSITE, '2026-11-23T10:15+01:00').assertStartsAfterAll([])).not.toThrow();
  });
});

describe('TimeEntry.assertStillRunning (#61, A-26)', () => {
  it('A-26: nennt das Ende einer inzwischen gestoppten Zeit', () => {
    const entry = start(WEBSITE, '2026-11-23T08:00+01:00');
    expect(() => entry.assertStillRunning()).not.toThrow();

    entry.stopOrDiscard(new Date('2026-11-23T09:30:59+01:00'));

    const error = captureError(() => entry.assertStillRunning());
    expect(error).toBeInstanceOf(BusinessRuleError);
    expect(error.message).toBe(
      'Die Zeit wurde inzwischen gestoppt. Bitte als Ende 23.11.2026 09:30 eintragen oder das Formular neu öffnen',
    );
  });
});

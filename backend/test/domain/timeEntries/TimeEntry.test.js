import { describe, expect, it } from 'vitest';
import { TimeEntry } from '../../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../../src/domain/timeEntries/TimeRange.js';
import { Project, PROJECT_STATUS } from '../../../src/domain/projects/Project.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';
import { FixedClock } from '../../support/FixedClock.js';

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

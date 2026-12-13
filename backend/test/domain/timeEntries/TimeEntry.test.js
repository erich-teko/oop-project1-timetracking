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

  it('FR-19: eine Zeit aus derselben Minute wird nicht als abgeschlossener Eintrag gespeichert', () => {
    const clock = new FixedClock('2026-12-08T10:00:15+01:00');
    const entry = TimeEntry.start(1, project(), 'Umsetzung', clock.now());
    expect(() => entry.stop(clock.now())).toThrow('mindestens 1 Minute');
    expect(entry.isOpen()).toBe(true);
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
});

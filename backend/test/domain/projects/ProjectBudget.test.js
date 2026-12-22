import { describe, expect, it } from 'vitest';
import { Project } from '../../../src/domain/projects/Project.js';
import { ProjectBudget } from '../../../src/domain/projects/ProjectBudget.js';
import { TimeEntry } from '../../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../../src/domain/timeEntries/TimeRange.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';

const project = (targetHours = 40) => new Project({ id: 1, userId: 1, customerId: 1, name: 'Website', targetHours });
const entry = (start, end = null, overrides = {}) => new TimeEntry({
  userId: 1, projectId: 1, description: 'Arbeit',
  range: new TimeRange(new Date(start), end === null ? null : new Date(end)), ...overrides,
});

describe('ProjectBudget (US-13, FR-17)', () => {
  it.each([
    ['AK-13.2', 40, '06', 75, false],
    ['AK-13.3', 40, '18', 105, true],
  ])('%s: summiert mehrere Einträge auch über 24 Stunden', (_id, targetHours, endHour, percent, exceeded) => {
    const entries = [
      entry('2026-12-01T00:00Z', '2026-12-02T00:00Z'),
      entry('2026-12-02T00:00Z', `2026-12-02T${endHour}:00Z`),
    ];
    const budget = new ProjectBudget({ project: project(targetHours), entries, now: new Date('2026-12-03T00:00Z') });
    expect(budget.actualMinutes).toBe((24 + Number(endHour)) * 60);
    expect(budget.budgetPercent).toBe(percent);
    expect(budget.isOverBudget).toBe(exceeded);
  });

  it.each([
    ['AK-13.4', 3, 60, 33, false],
    ['FR-17', 1, 0, 0, false],
    ['FR-17', 1, 59, 98, false],
    ['FR-17', 1, 60, 100, false],
    ['FR-17', 1, 61, 102, true],
    ['FR-17', 40, 2411, 100, false],
    ['FR-17', 40, 2412, 101, true],
  ])('%s: rundet %i Zielstunden und %i Minuten auf %i Prozent', (_id, hours, minutes, percent, exceeded) => {
    const now = new Date('2026-12-03T00:00Z');
    const start = new Date(now.getTime() - minutes * 60_000);
    const budget = new ProjectBudget({ project: project(hours), entries: [entry(start)], now });
    expect(budget.actualMinutes).toBe(minutes);
    expect(budget.budgetPercent).toBe(percent);
    expect(budget.isOverBudget).toBe(exceeded);
  });

  it('AK-13.1 / FR-17: ein Projekt ohne Zeiten hat 0 Minuten und 0 Prozent', () => {
    const budget = new ProjectBudget({ project: project(), entries: [], now: new Date('2026-12-03T00:00Z') });
    expect(budget).toMatchObject({ actualMinutes: 0, budgetPercent: 0, isOverBudget: false });
  });

  it('A-18 / FR-18: laufende Zeit zählt bis zur aktuellen Minute, auch nach mehreren Tagen', () => {
    const now = new Date('2026-12-03T08:01:59Z');
    const running = entry('2026-12-01T08:00:59Z');
    const budget = new ProjectBudget({ project: project(), entries: [running], now });
    expect(budget.actualMinutes).toBe(2881);
    running.stop(new Date('2026-12-01T09:00Z'));
    now.setTime(0);
    expect(budget.actualMinutes).toBe(2881);
    expect(Object.isFrozen(budget)).toBe(true);
  });

  it.each([
    ['Mitternacht', '2026-12-01T23:00+01:00', '2026-12-02T02:00+01:00', 180],
    ['Sommerzeit', '2026-03-29T01:30+01:00', '2026-03-29T03:30+02:00', 60],
    ['Winterzeit', '2026-10-25T01:30+02:00', '2026-10-25T03:30+01:00', 180],
  ])('FR-17 / FR-24 / FR-26: zählt bei %s jede Minute genau einmal', (_label, start, end, minutes) => {
    const budget = new ProjectBudget({ project: project(), entries: [entry(start, end)], now: new Date(end) });
    expect(budget.actualMinutes).toBe(minutes);
  });

  it('NFR-06: zählt weder fremde Benutzer noch andere Projekte', () => {
    const entries = [
      entry('2026-12-01T08:00Z', '2026-12-01T09:00Z'),
      entry('2026-12-01T08:00Z', '2026-12-01T12:00Z', { userId: 2 }),
      entry('2026-12-01T08:00Z', '2026-12-01T16:00Z', { projectId: 2 }),
    ];
    const budget = new ProjectBudget({ project: project(), entries, now: new Date('2026-12-02T00:00Z') });
    expect(budget.actualMinutes).toBe(60);
  });

  it.each([
    { project: null }, { entries: null }, { entries: [{}] }, { now: new Date('ungueltig') }, { now: null },
  ])('NFR-02: weist ungültige Budgetgrundlagen zurück (%o)', (overrides) => {
    expect(() => new ProjectBudget({ project: project(), entries: [], now: new Date('2026-12-01T00:00Z'), ...overrides }))
      .toThrow(ValidationError);
  });
});

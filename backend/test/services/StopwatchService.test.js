import { beforeEach, describe, expect, it } from 'vitest';
import { StopwatchService } from '../../src/services/StopwatchService.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { BusinessRuleError } from '../../src/domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../../src/domain/errors/NotFoundError.js';
import { ValidationError } from '../../src/domain/errors/ValidationError.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { FixedClock } from '../support/FixedClock.js';

const USER_ID = 1;
const OTHER_USER_ID = 2;

/** Zeitpunkt in Schweizer Winterzeit, zum Beispiel at('2026-11-23T08:00'). Montag ist der 23.11.2026. */
const at = (value) => new Date(`${value}+01:00`);

describe('StopwatchService (#61)', () => {
  let repositories;
  let clock;
  let service;
  let website;
  let hosting;

  beforeEach(async () => {
    repositories = new InMemoryRepositories();
    clock = new FixedClock(at('2026-11-23T08:00'));
    service = new StopwatchService({
      timeEntryRepository: repositories.timeEntries, projectRepository: repositories.projects, clock,
    });
    website = await addProject(USER_ID, 'Website');
    hosting = await addProject(USER_ID, 'Hosting');
  });

  async function addProject(userId, name) {
    const customer = await repositories.customers.create(createCustomer({
      id: null, userId, type: 'company', companyName: 'Muster AG',
      street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
    return repositories.projects.add(new Project({ userId, customerId: customer.id, name, targetHours: 40 }));
  }

  function startAt(time, project, description = 'Analyse') {
    clock.setTo(at(time));
    return service.start(USER_ID, { projectId: project.id, description });
  }

  function stopAt(time) {
    clock.setTo(at(time));
    return service.stop(USER_ID);
  }

  /** Alle Einträge als [Projekt-ID, Beginn, Ende]. */
  async function storedEntries() {
    const entries = await repositories.timeEntries.list(USER_ID);
    return entries.map(({ projectId, range }) => [projectId, range.start, range.end]);
  }

  describe('start (US-14)', () => {
    it('AK-14.1: Gegeben keine laufende Zeit, wenn ich um 08:00:40 starte, dann läuft eine Zeit mit Beginn 08:00', async () => {
      const result = await startAt('2026-11-23T08:00:40', website);

      expect(result.message).toBe('Website gestartet');
      expect(result.stoppedEntry).toBeNull();
      expect(result.projectName).toBe('Website');
      expect(result.entry.description).toBe('Analyse');
      expect(await storedEntries()).toEqual([[website.id, at('2026-11-23T08:00'), null]]);
    });

    it('AK-14.2: Gegeben Website läuft seit 08:00, wenn Hosting um 10:15:30 startet, dann ist Website 08:00–10:15 gestoppt', async () => {
      await startAt('2026-11-23T08:00', website);

      const result = await startAt('2026-11-23T10:15:30', hosting);

      expect(result.message).toBe('Website gestoppt, Hosting gestartet');
      expect(result.stoppedEntry.range.end).toEqual(at('2026-11-23T10:15'));
      expect(await storedEntries()).toEqual([
        [website.id, at('2026-11-23T08:00'), at('2026-11-23T10:15')],
        [hosting.id, at('2026-11-23T10:15'), null],
      ]);
    });

    it('AK-14.3: Gegeben eine Zeit läuft seit Sonntag, wenn ich am Montag starte, dann muss ich sie zuerst abschliessen', async () => {
      await startAt('2026-11-22T17:00', website);

      const attempt = startAt('2026-11-23T08:00', hosting);

      await expect(attempt).rejects.toThrow(BusinessRuleError);
      await expect(attempt).rejects.toThrow('Bitte zuerst die offene Zeit vom 22.11.2026 abschliessen');
      expect(await storedEntries()).toEqual([[website.id, at('2026-11-22T17:00'), null]]);
    });

    it.each(['', '  ', undefined])('AK-14.4: Wenn ich mit Beschreibung "%s" starte, dann läuft die bisherige Zeit unverändert weiter', async (description) => {
      await startAt('2026-11-23T08:00', website);
      clock.setTo(at('2026-11-23T10:15'));

      const attempt = service.start(USER_ID, { projectId: hosting.id, description });

      await expect(attempt).rejects.toThrow(ValidationError);
      await expect(attempt).rejects.toMatchObject({ field: 'description' });
      expect(await storedEntries()).toEqual([[website.id, at('2026-11-23T08:00'), null]]);
    });

    it('AK-14.5: Gegeben eine Zeit läuft seit 10:15:10, wenn ich um 10:15:50 starte, dann wird sie verworfen', async () => {
      await startAt('2026-11-23T10:15:10', website);

      const result = await startAt('2026-11-23T10:15:50', hosting);

      expect(result.message).toBe('Zeit unter einer Minute wurde verworfen, Hosting gestartet');
      expect(result.stoppedEntry).toBeNull();
      expect(await storedEntries()).toEqual([[hosting.id, at('2026-11-23T10:15'), null]]);
    });

    it('A-24: lehnt den Start vor dem Ende eines geplanten Eintrags ab', async () => {
      await repositories.timeEntries.add(new TimeEntry({
        userId: USER_ID, projectId: website.id, description: 'Geplant',
        range: new TimeRange(at('2026-11-23T14:00'), at('2026-11-23T15:00')),
      }));

      await expect(startAt('2026-11-23T13:30', hosting)).rejects.toThrow('Ein anderer Eintrag endet erst am 23.11.2026 um 15:00.');
    });

    it('FR-16: startet keine Zeit auf einem abgeschlossenen Projekt', async () => {
      await repositories.projects.close(hosting);

      await expect(startAt('2026-11-23T08:00', hosting)).rejects.toThrow(BusinessRuleError);
      expect(await storedEntries()).toEqual([]);
    });

    it('NFR-06: ein fremdes oder unbekanntes Projekt ergibt "nicht gefunden"', async () => {
      const foreign = await addProject(OTHER_USER_ID, 'Fremd');

      await expect(startAt('2026-11-23T08:00', foreign)).rejects.toThrow(NotFoundError);
      await expect(startAt('2026-11-23T08:00', { id: 999 })).rejects.toThrow('Projekt nicht gefunden.');
    });
  });

  describe('stop (US-15)', () => {
    it('AK-15.1: Gegeben eine Zeit läuft seit 08:00, wenn ich um 09:30:59 stoppe, dann ist das Ende 09:30 und die Dauer 1:30', async () => {
      await startAt('2026-11-23T08:00', website);

      const result = await stopAt('2026-11-23T09:30:59');

      expect(result.message).toBe('Website gestoppt');
      const [entry] = await repositories.timeEntries.list(USER_ID);
      expect(result.stoppedEntry.id).toBe(entry.id);
      expect(entry.range.end).toEqual(at('2026-11-23T09:30'));
      expect(entry.range.durationMinutes()).toBe(90);
    });

    it('AK-15.2: Gegeben eine Zeit läuft seit 08:00:40, wenn ich um 08:00:59 stoppe, dann wird sie verworfen', async () => {
      await startAt('2026-11-23T08:00:40', website);

      const result = await stopAt('2026-11-23T08:00:59');

      expect(result).toEqual({ message: 'Zeit unter einer Minute wurde verworfen', stoppedEntry: null });
      expect(await storedEntries()).toEqual([]);
    });

    it('AK-15.3: Gegeben keine laufende Zeit, dann lehnt das System das Stoppen ab', async () => {
      const attempt = service.stop(USER_ID);

      await expect(attempt).rejects.toThrow(BusinessRuleError);
      await expect(attempt).rejects.toThrow('Es läuft keine Zeit');
    });

    it('FR-23: lehnt das Stoppen nach mehr als 24 Stunden ab', async () => {
      await startAt('2026-11-22T17:00', website);

      await expect(stopAt('2026-11-23T17:01')).rejects.toThrow('Ein Eintrag darf höchstens 24 Stunden dauern');
    });

    it('NFR-06: stoppt nie die Zeit eines anderen Benutzers', async () => {
      await startAt('2026-11-23T08:00', website);

      await expect(service.stop(OTHER_USER_ID)).rejects.toThrow('Es läuft keine Zeit');
      expect(await service.running(USER_ID)).not.toBeNull();
    });
  });

  describe('running (AK-15.3)', () => {
    it('AK-15.3: liefert null ohne laufende Zeit und nach dem Stoppen', async () => {
      expect(await service.running(USER_ID)).toBeNull();
      await startAt('2026-11-23T08:00', website);
      await stopAt('2026-11-23T09:00');

      expect(await service.running(USER_ID)).toBeNull();
    });

    it('US-15: liefert die laufende Zeit mit dem Projektnamen, nur für den eigenen Benutzer (NFR-06)', async () => {
      const { entry } = await startAt('2026-11-23T08:00', website);

      const running = await service.running(USER_ID);

      expect(running.entry.id).toBe(entry.id);
      expect(running.projectName).toBe('Website');
      expect(await service.running(OTHER_USER_ID)).toBeNull();
    });
  });
});

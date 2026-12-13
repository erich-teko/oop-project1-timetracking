import { beforeEach, describe, expect, it } from 'vitest';
import { ProjectService } from '../../src/services/ProjectService.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { NotFoundError } from '../../src/domain/errors/NotFoundError.js';

const user = 1;
const newProject = { customerId: 1, name: 'Website', description: 'Neue Website mit 5 Seiten und Kontaktformular', targetHours: 40 };

describe('ProjectService (#60)', () => {
  let service;
  let repos;

  beforeEach(() => {
    repos = new InMemoryRepositories();
    service = new ProjectService({
      projects: repos.projects,
      timeEntries: repos.timeEntries,
      customers: { list: async () => [{ id: 1, name: 'Muster AG' }] },
    });
  });

  it('AK-10.1: legt ein aktives Projekt mit Kunde, Beschreibung und 40 Zielstunden an', async () => {
    const project = await service.create(user, newProject);
    expect(await service.list(user)).toEqual([expect.objectContaining({ ...newProject, id: project.id, status: 'ACTIVE' })]);
  });

  it.each([
    ['AK-10.2', { targetHours: 0 }, 'Zielstunden: ganze Zahl von 1 bis 9999'],
    ['AK-10.3', { targetHours: 12.5 }, 'Zielstunden: ganze Zahl von 1 bis 9999'],
    ['AK-10.4', { customerId: undefined }, 'Bitte einen Kunden auswählen.'],
    ['FR-11', { customerId: 2 }, 'Bitte einen gültigen Kunden auswählen.'],
    ['AK-10.6', { name: 'A'.repeat(81) }, 'Name: 1 bis 80 Zeichen'],
    ['FR-13', { name: '    ' }, 'Name: 1 bis 80 Zeichen'],
    ['AK-10.7', { description: 'A'.repeat(2001) }, 'Auftragsbeschreibung: höchstens 2000 Zeichen'],
    ['FR-12', { targetHours: 10_000 }, 'Zielstunden: ganze Zahl von 1 bis 9999'],
  ])('%s: speichert bei ungültigen Eingaben nichts', async (_id, fields, message) => {
    await expect(service.create(user, { ...newProject, ...fields })).rejects.toThrow(message);
    expect(await service.list(user)).toEqual([]);
  });

  it('AK-10.5: eine Beschreibung ist optional', async () => {
    expect((await service.create(user, { ...newProject, description: undefined })).description).toBe('');
  });

  it('AK-11.1 / AK-11.4: ändert Zielstunden und erhält Zeilenumbrüche', async () => {
    const { id } = await service.create(user, newProject);
    const description = 'Neue Website\nZusätzlich: Newsletter-Anmeldung';
    await service.update(user, id, { targetHours: 60, description });
    expect(await service.list(user)).toEqual([expect.objectContaining({ targetHours: 60, description })]);
  });

  it('AK-11.3 / FR-11: ein Projekt behält seinen ursprünglichen Kunden', async () => {
    const { id } = await service.create(user, newProject);
    await expect(service.update(user, id, { customerId: 2 })).rejects.toThrow('Der Kunde eines Projekts lässt sich nicht ändern.');
    expect((await repos.projects.findById(user, id)).customerId).toBe(1);
  });

  it('AK-12.1 / AK-12.3: erfasste Zeiten verhindern kein Abschliessen, geschlossene Projekte sind nicht auswählbar', async () => {
    const { id } = await service.create(user, newProject);
    await repos.timeEntries.add(new TimeEntry({
      userId: user, projectId: id, description: 'Umsetzung',
      range: new TimeRange(new Date('2026-12-07T08:00Z'), new Date('2026-12-08T00:30Z')),
    }));
    await repos.timeEntries.add(new TimeEntry({
      userId: user, projectId: id, description: 'Umsetzung',
      range: new TimeRange(new Date('2026-12-08T01:00Z'), new Date('2026-12-08T23:00Z')),
    }));
    const entries = await repos.timeEntries.list(user);
    const recordedMinutes = entries
      .filter((entry) => entry.projectId === id)
      .reduce((total, entry) => total + entry.range.durationMinutes(), 0);
    expect(recordedMinutes).toBe(38 * 60 + 30);
    expect((await service.close(user, id)).status).toBe('CLOSED');
    expect(await service.list(user, { activeOnly: true })).toEqual([]);
  });

  it('AK-12.2: wartet beim Abschluss, bis die laufende Zeit gestoppt ist', async () => {
    const project = await service.create(user, newProject);
    const entry = await repos.timeEntries.add(TimeEntry.start(user, project, 'Arbeit', new Date('2026-12-08T08:00Z')));
    await expect(service.close(user, project.id)).rejects.toThrow('Bitte zuerst die laufende Zeit stoppen');
    expect((await repos.projects.findById(user, project.id)).status).toBe('ACTIVE');
    entry.stop(new Date('2026-12-08T08:10Z'));
    await repos.timeEntries.update(entry);
    expect((await service.close(user, project.id)).status).toBe('CLOSED');
  });

  it('AK-11.2 / AK-12.4: geschlossene Projekte lassen sich weder bearbeiten noch wieder öffnen', async () => {
    const created = await service.create(user, newProject);
    const { id } = created;
    await service.close(user, id);
    for (const changes of [
      { name: 'Geänderter Name' },
      { description: 'Geänderte Beschreibung' },
      { targetHours: 60 },
    ]) {
      await expect(service.update(user, id, changes)).rejects.toThrow('Abgeschlossene Projekte');
    }
    await expect(service.update(user, id, { status: 'ACTIVE' })).rejects.toThrow('Abgeschlossene Projekte');
    expect(await repos.projects.findById(user, id)).toMatchObject({
      name: created.name, description: created.description, targetHours: created.targetHours, status: 'CLOSED',
    });
    expect((await service.close(user, id)).status).toBe('CLOSED');
  });

  it('NFR-06: fremde Projekte werden weder angezeigt noch geändert', async () => {
    const { id } = await service.create(user, newProject);
    expect(await service.list(2)).toEqual([]);
    await expect(service.update(2, id, { name: 'Änderung' })).rejects.toThrow(NotFoundError);
    await expect(service.close(2, id)).rejects.toThrow(NotFoundError);
  });
});

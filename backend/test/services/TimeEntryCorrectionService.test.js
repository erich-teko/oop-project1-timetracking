import { beforeEach, describe, expect, it } from 'vitest';
import { TimeEntryCorrectionService } from '../../src/services/TimeEntryCorrectionService.js';
import { InMemoryRepositories } from '../../src/repositories/InMemoryRepositories.js';
import { createCustomer } from '../../src/domain/customer/customerTypes.js';
import { Project } from '../../src/domain/projects/Project.js';
import { TimeEntry } from '../../src/domain/timeEntries/TimeEntry.js';
import { TimeRange } from '../../src/domain/timeEntries/TimeRange.js';
import { BusinessRuleError } from '../../src/domain/errors/BusinessRuleError.js';
import { CorrectionConfirmationRequiredError } from '../../src/domain/errors/CorrectionConfirmationRequiredError.js';
import { NotFoundError } from '../../src/domain/errors/NotFoundError.js';
import { ValidationError } from '../../src/domain/errors/ValidationError.js';
import { FixedClock } from '../support/FixedClock.js';

const USER_ID = 1;
const OTHER_USER_ID = 2;

/** Beispieldaten aus L2, US-20 und US-21: 23.11.2026, Europe/Zurich (UTC+1). */
const at = (value) => new Date(`2026-11-23T${value}:00+01:00`);
function range(from, to) {
  if (to === undefined) return new TimeRange(at(from));
  return new TimeRange(at(from), at(to));
}
const times = (entry) => [entry.range.start, entry.range.end];

/** Liefert den Fehler eines Promise, damit ein Test seinen Inhalt prüfen kann. */
async function rejectionOf(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('Es wurde ein Fehler erwartet, aber keiner geworfen.');
}

describe('TimeEntryCorrectionService (#62)', () => {
  let repositories;
  let clock;
  let service;
  let website;

  beforeEach(async () => {
    repositories = new InMemoryRepositories();
    clock = new FixedClock(at('18:00'));
    service = new TimeEntryCorrectionService({ timeEntryRepository: repositories.timeEntries, clock });
    website = await addProject('Website');
  });

  async function addProject(name, userId = USER_ID) {
    const customer = await repositories.customers.create(createCustomer({
      id: null, userId, type: 'company', companyName: 'Muster AG',
      street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz',
    }));
    return repositories.projects.add(new Project({ userId, customerId: customer.id, name, targetHours: 40 }));
  }

  async function store(from, to, { userId = USER_ID, projectId = website.id } = {}) {
    const entry = new TimeEntry({ userId, projectId, description: 'Umsetzung', range: range(from, to) });
    return (await repositories.timeEntries.add(entry)).entry;
  }

  /** Die bearbeitete Zeit ist 09:00–10:00 (L2, US-20). */
  const edited = (fields = {}) => new TimeEntry({
    userId: USER_ID, projectId: website.id, description: 'Besprechung', range: range('09:00', '10:00'), ...fields,
  });

  const listTimes = async () => (await repositories.timeEntries.list(USER_ID)).map(times);

  it('AK-20.5: speichert ohne Überschneidung direkt, ohne Rückfrage', async () => {
    await store('08:00', '09:00');
    await store('10:00', '11:00');

    const result = await service.save(USER_ID, edited());

    expect(result.entry.id).toEqual(expect.any(Number));
    expect(result.corrections).toEqual([]);
    expect(await listTimes()).toHaveLength(3);
  });

  it('AK-20.6 / FR-32: fragt bei Überschneidungen nach und speichert nichts', async () => {
    await store('08:00', '09:30');
    await store('09:45', '10:30');

    const error = await rejectionOf(service.save(USER_ID, edited()));

    expect(error).toBeInstanceOf(CorrectionConfirmationRequiredError);
    expect(error).toBeInstanceOf(BusinessRuleError);
    expect(error.message).toBe('Die Zeit überschneidet sich mit anderen Einträgen. Bitte die Korrekturen bestätigen.');
    expect(error.proposal.descriptions()).toEqual([
      '08:00–09:30 wird auf 08:00–09:00 gekürzt',
      '09:45–10:30 beginnt neu um 10:00',
    ]);
    expect(await listTimes()).toEqual([[at('08:00'), at('09:30')], [at('09:45'), at('10:30')]]);
  });

  it('AK-21.1: speichert nach "Übernehmen" alle Korrekturen zusammen', async () => {
    await store('08:00', '09:30');
    await store('09:45', '10:30');
    const { proposal } = await rejectionOf(service.save(USER_ID, edited()));

    const result = await service.save(USER_ID, edited(), proposal.fingerprint());

    expect(result.corrections).toEqual(proposal.descriptions());
    expect(times(result.entry)).toEqual([at('09:00'), at('10:00')]);
    expect(await listTimes()).toEqual([
      [at('08:00'), at('09:00')], [at('09:00'), at('10:00')], [at('10:00'), at('10:30')],
    ]);
  });

  it('AK-21.2: nach "Abbrechen" bleibt alles unverändert', async () => {
    await store('08:00', '09:30');
    await rejectionOf(service.save(USER_ID, edited()));

    expect(await listTimes()).toEqual([[at('08:00'), at('09:30')]]);
  });

  it('AK-21.4: berechnet den Vorschlag neu, wenn sich ein anderer Eintrag geändert hat', async () => {
    const first = await store('08:00', '09:30');
    const { proposal } = await rejectionOf(service.save(USER_ID, edited()));
    await repositories.timeEntries.update(first.copyWithRange(range('08:00', '09:45')));

    const error = await rejectionOf(service.save(USER_ID, edited(), proposal.fingerprint()));

    expect(error).toBeInstanceOf(CorrectionConfirmationRequiredError);
    expect(error.message).toBe('Der Korrekturvorschlag ist nicht mehr aktuell. Bitte den neuen Vorschlag prüfen.');
    expect(error.proposal.descriptions()).toEqual(['08:00–09:45 wird auf 08:00–09:00 gekürzt']);
    expect(await listTimes()).toEqual([[at('08:00'), at('09:45')]]);
  });

  it('FR-32: ein alter Fingerabdruck bestätigt keine geänderte bearbeitete Zeit', async () => {
    await store('08:00', '17:00');
    const { proposal } = await rejectionOf(service.save(USER_ID, edited({ range: range('12:00', '12:30') })));

    const error = await rejectionOf(
      service.save(USER_ID, edited({ range: range('08:30', '16:30') }), proposal.fingerprint()),
    );

    expect(error).toBeInstanceOf(CorrectionConfirmationRequiredError);
    expect(error.message).toBe('Der Korrekturvorschlag ist nicht mehr aktuell. Bitte den neuen Vorschlag prüfen.');
    expect(await listTimes()).toEqual([[at('08:00'), at('17:00')]]);
  });

  it('FR-22: lehnt ab, wenn neben der bearbeiteten laufenden Zeit ein Eintrag später beginnt', async () => {
    const running = await store('09:45');
    await store('09:30', '11:00');
    clock.setTo(at('10:00'));

    const error = await rejectionOf(service.save(USER_ID, running.copyWithRange(range('09:00'))));

    expect(error).not.toBeInstanceOf(CorrectionConfirmationRequiredError);
    expect(error.message).toBe('Die Zeit braucht ein Ende, weil der Eintrag 09:30–11:00 in der Zukunft endet.');
    expect(await listTimes()).toEqual([[at('09:30'), at('11:00')], [at('09:45'), null]]);
  });

  it('A-20: verschiebt den Beginn einer laufenden Zeit nicht in die Zukunft', async () => {
    const running = await store('10:30');
    clock.setTo(at('11:00'));

    const error = await rejectionOf(service.save(USER_ID, running.copyWithRange(range('13:00'))));

    expect(error).toBeInstanceOf(ValidationError);
    expect(await listTimes()).toEqual([[at('10:30'), null]]);
  });

  it('AK-21.4: speichert direkt, wenn die Überschneidung inzwischen verschwunden ist', async () => {
    const first = await store('08:00', '09:30');
    const { proposal } = await rejectionOf(service.save(USER_ID, edited()));
    await repositories.timeEntries.remove(USER_ID, first.id);

    const result = await service.save(USER_ID, edited(), proposal.fingerprint());

    expect(result.corrections).toEqual([]);
    expect(await listTimes()).toEqual([[at('09:00'), at('10:00')]]);
  });

  it('AK-20.8 / FR-29: nimmt die aktuelle Zeit aus der Clock', async () => {
    await store('09:30');
    clock.setTo(at('09:45'));

    const error = await rejectionOf(service.save(USER_ID, edited()));

    expect(error.proposal.descriptions()).toEqual(['09:30–läuft wird gelöscht']);
  });

  it('AK-20.10 / FR-22: lehnt ohne Korrekturvorschlag ab', async () => {
    await store('08:00');
    clock.setTo(at('10:30'));

    const error = await rejectionOf(service.save(USER_ID, edited()));

    expect(error).toBeInstanceOf(BusinessRuleError);
    expect(error).not.toBeInstanceOf(CorrectionConfirmationRequiredError);
    expect(error.message).toBe('Es läuft eine Zeit seit 08:00. Ein Eintrag darf nicht später beginnen');
  });

  it('AK-22.1 / AK-22.2: lehnt ab, wenn ein Eintrag eines abgeschlossenen Projekts betroffen wäre', async () => {
    await store('08:00', '09:30');
    await repositories.projects.close(website);
    const shop = await addProject('Shop');

    const error = await rejectionOf(service.save(USER_ID, edited({ projectId: shop.id })));

    expect(error).not.toBeInstanceOf(CorrectionConfirmationRequiredError);
    expect(error.message).toBe('Der Eintrag 08:00–09:30 gehört zu einem abgeschlossenen Projekt und lässt sich nicht ändern.');
    expect(await listTimes()).toEqual([[at('08:00'), at('09:30')]]);
  });

  it('AK-20.9 / NFR-06: Einträge anderer Benutzer zählen nicht, fremde Einträge sind nicht erreichbar', async () => {
    const foreignProject = await addProject('Fremd', OTHER_USER_ID);
    await store('08:00', '09:30', { userId: OTHER_USER_ID, projectId: foreignProject.id });

    expect((await service.save(USER_ID, edited())).corrections).toEqual([]);
    await expect(service.save(OTHER_USER_ID, edited())).rejects.toThrow(NotFoundError);
  });
});

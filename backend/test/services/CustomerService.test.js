import { beforeEach, describe, expect, it } from 'vitest';
import { CustomerService } from '../../src/services/CustomerService.js';
import { InMemoryCustomerRepository } from '../../src/repositories/InMemoryCustomerRepository.js';
import { CompanyCustomer } from '../../src/domain/customer/CompanyCustomer.js';
import { PrivateCustomer } from '../../src/domain/customer/PrivateCustomer.js';
import { ValidationError } from '../../src/domain/errors/ValidationError.js';
import { BusinessRuleError } from '../../src/domain/errors/BusinessRuleError.js';
import { NotFoundError } from '../../src/domain/errors/NotFoundError.js';
import { FakeProjectCounts } from '../support/FakeProjectCounts.js';

const USER_ID = 1;
const OTHER_USER_ID = 2;
const UNKNOWN_ID = 999;

/** Eingaben aus AK-05.1. */
const MUSTER_AG = Object.freeze({
  type: 'company',
  companyName: 'Muster AG',
  street: 'Bahnhofstrasse 1',
  zip: '6003',
  city: 'Luzern',
  country: 'Schweiz',
});

/** Eingaben aus AK-06.1 mit einer gültigen Adresse. */
const HANS_MEIER = Object.freeze({
  type: 'private',
  firstName: 'Hans',
  lastName: 'Meier',
  street: 'Seestrasse 5',
  zip: '6300',
  city: 'Zug',
  country: 'Schweiz',
});

/**
 * Repository, bei dem ein anderer Aufruf den Kunden zwischen Laden und Speichern löscht.
 * update() und delete() finden ihn darum nicht mehr.
 */
class VanishingCustomerRepository extends InMemoryCustomerRepository {
  async update() {
    return null;
  }

  async delete() {
    return false;
  }
}

/** Führt fn aus und gibt den Fehler zurück. Schlägt fehl, wenn kein Fehler kommt. */
async function captureAsyncError(fn) {
  try {
    await fn();
  } catch (error) {
    return error;
  }
  throw new Error('Es wurde ein Fehler erwartet, aber keiner geworfen.');
}

describe('CustomerService', () => {
  let repository;
  let projectCounts;
  let service;

  beforeEach(() => {
    repository = new InMemoryCustomerRepository();
    projectCounts = new FakeProjectCounts();
    service = new CustomerService({ customerRepository: repository, projectCounts });
  });

  function names(entries) {
    return entries.map((entry) => entry.customer.displayName());
  }

  describe('create (US-05, US-06)', () => {
    it('AK-05.1: erfasst "Muster AG", danach steht sie in der Kundenliste', async () => {
      const saved = await service.create(USER_ID, MUSTER_AG);

      expect(saved).toBeInstanceOf(CompanyCustomer);
      expect(saved.id).not.toBeNull();
      expect(names(await service.list(USER_ID))).toEqual(['Muster AG']);
    });

    it('AK-05.2: speichert nicht, wenn der Firmenname leer ist, und meldet das Feld', async () => {
      const error = await captureAsyncError(() => service.create(USER_ID, { ...MUSTER_AG, companyName: '' }));

      expect(error).toBeInstanceOf(ValidationError);
      expect(error.field).toBe('companyName');
      expect(await service.list(USER_ID)).toEqual([]);
    });

    it('AK-05.3: speichert nicht bei "Schweiz" und PLZ "600"', async () => {
      const error = await captureAsyncError(() => service.create(USER_ID, { ...MUSTER_AG, zip: '600' }));

      expect(error.message).toBe('PLZ muss 4 Ziffern haben');
      expect(error.field).toBe('zip');
      expect(await service.list(USER_ID)).toEqual([]);
    });

    it('AK-05.4: speichert ohne Kontaktperson und UID-Nummer', async () => {
      const saved = await service.create(USER_ID, MUSTER_AG);

      expect(saved.contactPerson).toBe('');
      expect(saved.uidNumber).toBe('');
    });

    it('AK-06.1: erfasst "Hans Meier", danach steht er als "Meier Hans" in der Liste', async () => {
      const saved = await service.create(USER_ID, HANS_MEIER);

      expect(saved).toBeInstanceOf(PrivateCustomer);
      expect(names(await service.list(USER_ID))).toEqual(['Meier Hans']);
    });

    it('AK-06.2: speichert nicht, wenn der Nachname leer ist, und meldet das Feld', async () => {
      const error = await captureAsyncError(() => service.create(USER_ID, { ...HANS_MEIER, lastName: '' }));

      expect(error.field).toBe('lastName');
      expect(await service.list(USER_ID)).toEqual([]);
    });

    it('lehnt eine fehlende Art beim Feld type ab', async () => {
      const error = await captureAsyncError(() => service.create(USER_ID, { ...MUSTER_AG, type: undefined }));

      expect(error).toBeInstanceOf(ValidationError);
      expect(error.field).toBe('type');
    });

    it('A-10: setzt beim Erfassen "Schweiz", wenn das Land fehlt', async () => {
      const withoutCountry = { ...MUSTER_AG };
      delete withoutCountry.country;

      const saved = await service.create(USER_ID, withoutCountry);

      expect(saved.address.country).toBe('Schweiz');
    });

    it('A-10: prüft beim Erfassen ohne Land die Schweizer PLZ', async () => {
      const withoutCountry = { ...MUSTER_AG, zip: '600' };
      delete withoutCountry.country;

      const error = await captureAsyncError(() => service.create(USER_ID, withoutCountry));

      expect(error.field).toBe('zip');
      expect(error.message).toBe('PLZ muss 4 Ziffern haben');
    });

    it('A-10: lehnt beim Erfassen ein leeres Land ab', async () => {
      const error = await captureAsyncError(() => service.create(USER_ID, { ...MUSTER_AG, country: '' }));

      expect(error.field).toBe('country');
      expect(error.message).toBe('Bitte ein Land eingeben.');
    });

    it('FR-01: übernimmt weder ID noch Benutzer aus den Eingaben', async () => {
      const saved = await service.create(USER_ID, { ...MUSTER_AG, id: 77, userId: OTHER_USER_ID });

      expect(saved.userId).toBe(USER_ID);
      expect(saved.id).not.toBe(77);
      expect(await service.list(OTHER_USER_ID)).toEqual([]);
    });
  });

  describe('list (US-08)', () => {
    it('AK-08.1: liefert pro Kunde Anzeigename, Ort und Anzahl Projekte', async () => {
      const muster = await service.create(USER_ID, MUSTER_AG);
      projectCounts.setCount(USER_ID, muster.id, 2);

      const [entry] = await service.list(USER_ID);

      expect(entry.customer.displayName()).toBe('Muster AG');
      expect(entry.customer.address.city).toBe('Luzern');
      expect(entry.projectCount).toBe(2);
    });

    it('AK-08.1: zeigt 0 Projekte für einen Kunden ohne Projekte', async () => {
      await service.create(USER_ID, HANS_MEIER);

      const [entry] = await service.list(USER_ID);

      expect(entry.projectCount).toBe(0);
    });

    it('AK-08.2: sortiert alphabetisch nach Anzeigename', async () => {
      await service.create(USER_ID, MUSTER_AG);
      await service.create(USER_ID, HANS_MEIER);
      await service.create(USER_ID, { ...MUSTER_AG, companyName: 'Alpha GmbH' });

      expect(names(await service.list(USER_ID))).toEqual(['Alpha GmbH', 'Meier Hans', 'Muster AG']);
    });

    it('AK-08.2: sortiert ohne Unterschied zwischen Gross- und Kleinschreibung und mit Umlauten', async () => {
      await service.create(USER_ID, { ...MUSTER_AG, companyName: 'beta AG' });
      await service.create(USER_ID, { ...MUSTER_AG, companyName: 'Zürich Bau' });
      await service.create(USER_ID, { ...MUSTER_AG, companyName: 'Ärztehaus AG' });

      expect(names(await service.list(USER_ID))).toEqual(['Ärztehaus AG', 'beta AG', 'Zürich Bau']);
    });

    it('AK-08.2: ordnet gleiche Namen nach der Reihenfolge des Erfassens', async () => {
      const first = await service.create(USER_ID, MUSTER_AG);
      const second = await service.create(USER_ID, { ...MUSTER_AG, city: 'Zug', zip: '6300' });

      const entries = await service.list(USER_ID);

      expect(entries.map((entry) => entry.customer.id)).toEqual([first.id, second.id]);
    });

    it('AK-08.3: liefert eine leere Liste, wenn es noch keine Kunden gibt', async () => {
      expect(await service.list(USER_ID)).toEqual([]);
    });

    it('FR-01: zeigt keine Kunden eines anderen Benutzers', async () => {
      await service.create(OTHER_USER_ID, MUSTER_AG);

      expect(await service.list(USER_ID)).toEqual([]);
    });
  });

  describe('update (US-07)', () => {
    it('AK-07.1: ändert Ort auf "Zug" und PLZ auf "6300", die Liste zeigt den neuen Ort', async () => {
      const muster = await service.create(USER_ID, MUSTER_AG);

      await service.update(USER_ID, muster.id, { ...MUSTER_AG, zip: '6300', city: 'Zug' });

      const [entry] = await service.list(USER_ID);
      expect(entry.customer.address.city).toBe('Zug');
      expect(entry.customer.address.zip).toBe('6300');
    });

    it('AK-07.2: speichert nicht, wenn ein Pflichtfeld geleert wird, die bisherigen Daten bleiben', async () => {
      const muster = await service.create(USER_ID, MUSTER_AG);

      const error = await captureAsyncError(() => service.update(USER_ID, muster.id, { ...MUSTER_AG, companyName: '' }));

      expect(error).toBeInstanceOf(ValidationError);
      expect(error.field).toBe('companyName');
      const [entry] = await service.list(USER_ID);
      expect(entry.customer.displayName()).toBe('Muster AG');
    });

    it('AK-07.3, A-12: lehnt eine andere Art ab und ändert nichts', async () => {
      const muster = await service.create(USER_ID, MUSTER_AG);

      const error = await captureAsyncError(() =>
        service.update(USER_ID, muster.id, { ...HANS_MEIER, type: 'private' }),
      );

      expect(error).toBeInstanceOf(BusinessRuleError);
      expect(error.message).toBe('Die Art des Kunden lässt sich nicht ändern.');
      const [entry] = await service.list(USER_ID);
      expect(entry.customer).toBeInstanceOf(CompanyCustomer);
    });

    it('AK-07.3: lässt die Art weg, ohne sie zu ändern', async () => {
      const meier = await service.create(USER_ID, HANS_MEIER);
      const withoutType = { ...HANS_MEIER, lastName: 'Muster' };
      delete withoutType.type;

      const saved = await service.update(USER_ID, meier.id, withoutType);

      expect(saved).toBeInstanceOf(PrivateCustomer);
      expect(saved.displayName()).toBe('Muster Hans');
    });

    it.each([
      ['Österreich', '1234', 'Wien'],
      ['Deutschland', '10115', 'Berlin'],
    ])('A-10: verlangt beim Bearbeiten das Land, ein Kunde in %s bleibt unverändert', async (country, zip, city) => {
      const customer = await service.create(USER_ID, { ...MUSTER_AG, country, zip, city });
      const withoutCountry = { ...MUSTER_AG, zip, city, street: 'Hauptstrasse 2' };
      delete withoutCountry.country;

      const error = await captureAsyncError(() => service.update(USER_ID, customer.id, withoutCountry));

      expect(error).toBeInstanceOf(ValidationError);
      expect(error.field).toBe('country');
      expect(error.message).toBe('Bitte ein Land eingeben.');
      const [entry] = await service.list(USER_ID);
      expect(entry.customer.address.country).toBe(country);
      expect(entry.customer.address.street).toBe('Bahnhofstrasse 1');
    });

    it('AK-07.3: behandelt type null wie eine fehlende Art', async () => {
      const muster = await service.create(USER_ID, MUSTER_AG);

      const saved = await service.update(USER_ID, muster.id, { ...MUSTER_AG, type: null, city: 'Zug', zip: '6300' });

      expect(saved).toBeInstanceOf(CompanyCustomer);
      expect(saved.address.city).toBe('Zug');
    });

    it('NFR-06: meldet einen unbekannten Kunden als nicht gefunden', async () => {
      const error = await captureAsyncError(() => service.update(USER_ID, UNKNOWN_ID, MUSTER_AG));

      expect(error).toBeInstanceOf(NotFoundError);
      expect(error.message).toBe('Kunde nicht gefunden.');
    });

    it('NFR-06: meldet "nicht gefunden", wenn der Kunde beim Speichern nicht mehr da ist', async () => {
      const vanishing = new VanishingCustomerRepository();
      const muster = await vanishing.create(new CompanyCustomer({ ...MUSTER_AG, userId: USER_ID }));
      const vanishingService = new CustomerService({ customerRepository: vanishing, projectCounts });

      const error = await captureAsyncError(() => vanishingService.update(USER_ID, muster.id, MUSTER_AG));

      expect(error).toBeInstanceOf(NotFoundError);
    });

    it('FR-01: ändert den Kunden eines anderen Benutzers nicht', async () => {
      const foreign = await service.create(OTHER_USER_ID, MUSTER_AG);

      const error = await captureAsyncError(() =>
        service.update(USER_ID, foreign.id, { ...MUSTER_AG, zip: '6300', city: 'Zug' }),
      );

      expect(error).toBeInstanceOf(NotFoundError);
      const [entry] = await service.list(OTHER_USER_ID);
      expect(entry.customer.address.city).toBe('Luzern');
    });
  });

  describe('delete (US-09)', () => {
    it('AK-09.1: löscht einen Kunden ohne Projekte', async () => {
      const muster = await service.create(USER_ID, MUSTER_AG);

      await service.delete(USER_ID, muster.id);

      expect(await service.list(USER_ID)).toEqual([]);
    });

    it('AK-09.2: lehnt einen Kunden mit einem Projekt ab, der Kunde bleibt', async () => {
      const muster = await service.create(USER_ID, MUSTER_AG);
      projectCounts.setCount(USER_ID, muster.id, 1);

      const error = await captureAsyncError(() => service.delete(USER_ID, muster.id));

      expect(error).toBeInstanceOf(BusinessRuleError);
      expect(error.message).toBe('Kunde hat noch Projekte und kann nicht gelöscht werden');
      expect(names(await service.list(USER_ID))).toEqual(['Muster AG']);
    });

    it('FR-10: zählt nur die Projekte des zu löschenden Kunden', async () => {
      const muster = await service.create(USER_ID, MUSTER_AG);
      const meier = await service.create(USER_ID, HANS_MEIER);
      projectCounts.setCount(USER_ID, muster.id, 3);

      await service.delete(USER_ID, meier.id);

      expect(names(await service.list(USER_ID))).toEqual(['Muster AG']);
    });

    it('NFR-06: meldet einen unbekannten Kunden als nicht gefunden', async () => {
      const error = await captureAsyncError(() => service.delete(USER_ID, UNKNOWN_ID));

      expect(error).toBeInstanceOf(NotFoundError);
    });

    it('NFR-06: meldet "nicht gefunden", wenn der Kunde beim Löschen nicht mehr da ist', async () => {
      const vanishing = new VanishingCustomerRepository();
      const muster = await vanishing.create(new CompanyCustomer({ ...MUSTER_AG, userId: USER_ID }));
      const vanishingService = new CustomerService({ customerRepository: vanishing, projectCounts });

      const error = await captureAsyncError(() => vanishingService.delete(USER_ID, muster.id));

      expect(error).toBeInstanceOf(NotFoundError);
    });

    it('FR-01: löscht den Kunden eines anderen Benutzers nicht', async () => {
      const foreign = await service.create(OTHER_USER_ID, MUSTER_AG);

      const error = await captureAsyncError(() => service.delete(USER_ID, foreign.id));

      expect(error).toBeInstanceOf(NotFoundError);
      expect(await service.list(OTHER_USER_ID)).toHaveLength(1);
    });
  });
});

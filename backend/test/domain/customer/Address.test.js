import { describe, expect, it } from 'vitest';
import { Address, SWITZERLAND } from '../../../src/domain/customer/Address.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';
import { captureError } from '../../support/captureError.js';

/** Gültige Adresse aus AK-05.1. */
const LUZERN = Object.freeze({ street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern', country: 'Schweiz' });

describe('Address', () => {
  it('AK-05.1: übernimmt "Bahnhofstrasse 1", "6003", "Luzern" und "Schweiz"', () => {
    const address = new Address(LUZERN);

    expect(address.street).toBe('Bahnhofstrasse 1');
    expect(address.zip).toBe('6003');
    expect(address.city).toBe('Luzern');
    expect(address.country).toBe('Schweiz');
  });

  it('AK-05.3: lehnt bei "Schweiz" die PLZ "600" ab', () => {
    const error = captureError(() => new Address({ ...LUZERN, zip: '600' }));

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.message).toBe('PLZ muss 4 Ziffern haben');
    expect(error.field).toBe('zip');
  });

  it.each(['60031', '60a3', '6 03'])('FR-09: lehnt bei "Schweiz" die PLZ "%s" ab', (zip) => {
    const error = captureError(() => new Address({ ...LUZERN, zip }));

    expect(error.message).toBe('PLZ muss 4 Ziffern haben');
    expect(error.field).toBe('zip');
  });

  it('A-11: prüft die Schweizer PLZ auch bei " schweiz " klein und mit Leerzeichen am Rand', () => {
    const error = captureError(() => new Address({ ...LUZERN, zip: '600', country: ' schweiz ' }));

    expect(error.message).toBe('PLZ muss 4 Ziffern haben');
  });

  it('FR-09: lässt in einem anderen Land eine PLZ mit 5 Ziffern zu', () => {
    const address = new Address({ street: 'Unter den Linden 1', zip: '10117', city: 'Berlin', country: 'Deutschland' });

    expect(address.zip).toBe('10117');
    expect(address.country).toBe('Deutschland');
  });

  it('A-10: setzt kein Land von selbst, ein fehlendes Land ist ein Fehler', () => {
    const error = captureError(() => new Address({ street: 'Bahnhofstrasse 1', zip: '6003', city: 'Luzern' }));

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('country');
    expect(error.message).toBe('Bitte ein Land eingeben.');
  });

  it('A-10: nennt "Schweiz" als Land mit vierstelliger PLZ', () => {
    expect(SWITZERLAND).toBe('Schweiz');
  });

  it.each([
    ['street', 'Bitte eine Strasse eingeben.'],
    ['zip', 'Bitte eine PLZ eingeben.'],
    ['city', 'Bitte einen Ort eingeben.'],
    ['country', 'Bitte ein Land eingeben.'],
  ])('FR-09: lehnt ein leeres Feld %s ab', (field, message) => {
    const error = captureError(() => new Address({ ...LUZERN, [field]: '' }));

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe(field);
    expect(error.message).toBe(message);
  });

  it.each(['street', 'zip', 'city', 'country'])('FR-09: lehnt ein fehlendes Feld %s ab', (field) => {
    const error = captureError(() => new Address({ ...LUZERN, [field]: undefined }));

    expect(error.field).toBe(field);
  });

  it.each(['street', 'zip', 'city', 'country'])('A-15: lehnt im Feld %s mehr als 100 Zeichen ab', (field) => {
    const error = captureError(() => new Address({ ...LUZERN, [field]: 'A'.repeat(101) }));

    expect(error.field).toBe(field);
    expect(error.message).toBe('Bitte höchstens 100 Zeichen eingeben.');
  });

  it('FR-09: lehnt eine Strasse nur aus Leerzeichen ab', () => {
    const error = captureError(() => new Address({ ...LUZERN, street: '   ' }));

    expect(error.field).toBe('street');
  });

  it('FR-09: lehnt ein Land null ab, statt "Schweiz" zu setzen', () => {
    const error = captureError(() => new Address({ ...LUZERN, country: null }));

    expect(error.field).toBe('country');
  });

  it('entfernt Leerzeichen am Rand', () => {
    const address = new Address({ street: ' Bahnhofstrasse 1 ', zip: ' 6003 ', city: ' Luzern ', country: ' Schweiz ' });

    expect(address.street).toBe('Bahnhofstrasse 1');
    expect(address.zip).toBe('6003');
    expect(address.city).toBe('Luzern');
    expect(address.country).toBe('Schweiz');
  });

  it('ist unveränderlich', () => {
    const address = new Address(LUZERN);

    expect(() => {
      address.city = 'Zug';
    }).toThrow(TypeError);
    expect(address.city).toBe('Luzern');
  });

  it('ist gleich einer Adresse mit denselben Werten', () => {
    expect(new Address(LUZERN).equals(new Address(LUZERN))).toBe(true);
  });

  it('ist ungleich einer Adresse mit anderem Ort', () => {
    const zug = new Address({ ...LUZERN, zip: '6300', city: 'Zug' });

    expect(new Address(LUZERN).equals(zug)).toBe(false);
  });

  it('ist ungleich einem Objekt, das keine Adresse ist', () => {
    expect(new Address(LUZERN).equals({ ...LUZERN })).toBe(false);
  });
});

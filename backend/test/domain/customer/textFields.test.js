import { describe, expect, it } from 'vitest';
import { MAX_TEXT_LENGTH, optionalText, requiredText } from '../../../src/domain/customer/textFields.js';
import { ValidationError } from '../../../src/domain/errors/ValidationError.js';

const RULE = { field: 'companyName', message: 'Bitte einen Firmennamen eingeben.' };

describe('requiredText', () => {
  it('liefert den Text ohne Leerzeichen am Rand', () => {
    expect(requiredText('  Muster AG ', RULE)).toBe('Muster AG');
  });

  it.each(['', '   ', undefined, null, 42])('lehnt "%s" mit Feld und Meldung ab', (value) => {
    let error;
    try {
      requiredText(value, RULE);
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('companyName');
    expect(error.message).toBe('Bitte einen Firmennamen eingeben.');
  });
});

describe('requiredText mit Höchstlänge (A-15)', () => {
  it('legt die Höchstlänge auf 100 Zeichen fest', () => {
    expect(MAX_TEXT_LENGTH).toBe(100);
  });

  it('A-15: akzeptiert genau 100 Zeichen', () => {
    expect(requiredText('A'.repeat(100), RULE)).toHaveLength(100);
  });

  it('A-15: zählt Leerzeichen am Rand nicht mit', () => {
    expect(requiredText(`  ${'A'.repeat(100)}  `, RULE)).toHaveLength(100);
  });

  it('A-14, A-15: lehnt 101 Zeichen mit Feld und Meldung ab', () => {
    let error;
    try {
      requiredText('A'.repeat(101), RULE);
    } catch (caught) {
      error = caught;
    }

    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe('companyName');
    expect(error.message).toBe('Bitte höchstens 100 Zeichen eingeben.');
  });
});

describe('optionalText', () => {
  const OPTIONAL_RULE = { field: 'contactPerson', message: 'Bitte eine gültige Kontaktperson eingeben.' };

  it('liefert den Text ohne Leerzeichen am Rand', () => {
    expect(optionalText(' Anna Muster ', OPTIONAL_RULE)).toBe('Anna Muster');
  });

  it.each([undefined, null, '', '   '])('macht aus "%s" einen leeren Text', (value) => {
    expect(optionalText(value, OPTIONAL_RULE)).toBe('');
  });

  it('lehnt einen Wert ab, der kein Text ist', () => {
    expect(() => optionalText(42, OPTIONAL_RULE)).toThrow(ValidationError);
  });

  it('A-15: lehnt auch bei einem freiwilligen Feld 101 Zeichen ab', () => {
    expect(() => optionalText('A'.repeat(101), OPTIONAL_RULE)).toThrow('Bitte höchstens 100 Zeichen eingeben.');
  });

  it('A-15: akzeptiert bei einem freiwilligen Feld genau 100 Zeichen', () => {
    expect(optionalText('A'.repeat(100), OPTIONAL_RULE)).toHaveLength(100);
  });
});

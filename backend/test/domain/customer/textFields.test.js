import { describe, expect, it } from 'vitest';
import { optionalText, requiredText } from '../../../src/domain/customer/textFields.js';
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
});

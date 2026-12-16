import { describe, expect, it } from 'vitest';
import { DomainError } from '../../../src/domain/errors/DomainError.js';
import { NotFoundError } from '../../../src/domain/errors/NotFoundError.js';

describe('NotFoundError', () => {
  it('NFR-06: ist ein Domänenfehler mit eigenem Namen', () => {
    const error = new NotFoundError('Kunde nicht gefunden.');

    expect(error).toBeInstanceOf(DomainError);
    expect(error.name).toBe('NotFoundError');
    expect(error.message).toBe('Kunde nicht gefunden.');
  });
});

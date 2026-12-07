import { describe, expect, it } from 'vitest';
import { isUniqueConstraintViolation } from '../../../src/repositories/prisma/prismaErrors.js';
import { Prisma } from '../../../src/generated/prisma/client.ts';

const CLIENT_VERSION = '7.10.1';

describe('isUniqueConstraintViolation', () => {
  it('erkennt den Prisma-Fehler P2002', () => {
    const error = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: CLIENT_VERSION,
    });

    expect(isUniqueConstraintViolation(error)).toBe(true);
  });

  it('übergeht andere Prisma-Fehler, zum Beispiel einen fehlenden Datensatz', () => {
    const error = new Prisma.PrismaClientKnownRequestError('Record not found', {
      code: 'P2025',
      clientVersion: CLIENT_VERSION,
    });

    expect(isUniqueConstraintViolation(error)).toBe(false);
  });

  it.each([new Error('P2002'), { code: 'P2002' }, undefined])('übergeht Fehler, die nicht von Prisma stammen: %o', (error) => {
    expect(isUniqueConstraintViolation(error)).toBe(false);
  });
});

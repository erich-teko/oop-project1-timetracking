import { Prisma } from '../../generated/prisma/client.ts';

/** Fehlercode von Prisma für einen verletzten Unique-Index. */
const UNIQUE_CONSTRAINT_FAILED = 'P2002';

/**
 * Prüft, ob ein Fehler von Prisma einen Unique-Index verletzt,
 * zum Beispiel einen bereits vergebenen Benutzernamen (FR-02).
 *
 * Ein Prisma-Repository übersetzt diesen Fehler in einen Fehler der Domäne.
 * So erfahren Services nichts von Prisma (NFR-12).
 *
 * @param {unknown} error
 * @returns {boolean}
 */
export function isUniqueConstraintViolation(error) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === UNIQUE_CONSTRAINT_FAILED;
}

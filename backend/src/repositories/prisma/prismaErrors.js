import { Prisma } from '../../generated/prisma/client.ts';

/** Fehlercode von Prisma für einen verletzten Unique-Index. */
const UNIQUE_CONSTRAINT_FAILED = 'P2002';
const FOREIGN_KEY_CONSTRAINT_FAILED = 'P2003';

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

/**
 * Prüft, ob ein Prisma-Fehler eine Fremdschlüssel-Restriktion verletzt.
 * Das Kunden-Repository nutzt dies für die Löschsperre gemäss FR-10.
 *
 * @param {unknown} error
 * @returns {boolean}
 */
export function isForeignKeyConstraintViolation(error) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === FOREIGN_KEY_CONSTRAINT_FAILED;
}

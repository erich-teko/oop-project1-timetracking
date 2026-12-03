import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from '../../generated/prisma/client.ts';

/**
 * Erzeugt den Prisma-Client für eine SQLite-Datei.
 *
 * Prisma 7 spricht SQLite nur über einen Driver Adapter an, hier better-sqlite3.
 * Die Verbindung entsteht erst bei der ersten Abfrage.
 * Die Datei muss schon bestehen, also mit `npm run db:setup` angelegt sein.
 * Sonst würde SQLite still eine leere Datei ohne Tabellen anlegen.
 * Diese Funktion ist die einzige Stelle, die einen PrismaClient erzeugt (NFR-12).
 *
 * @param {{ databaseUrl: string }} options Adresse der Datei, z. B. "file:/pfad/zu/dev.db"
 * @returns {PrismaClient}
 */
export function createPrismaClient({ databaseUrl }) {
  const adapter = new PrismaBetterSqlite3({ url: databaseUrl, fileMustExist: true });
  return new PrismaClient({ adapter });
}

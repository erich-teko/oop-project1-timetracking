import { Repositories } from '../Repositories.js';

/**
 * Datenablage in SQLite über Prisma.
 *
 * Sie erhält den Prisma-Client von server.js und erzeugt ihn nicht selbst.
 * Sie übernimmt ihn aber: `close()` trennt die Verbindung.
 *
 * Ein Feature-Issue erzeugt hier sein Prisma-Repository mit demselben Client,
 * zum Beispiel `new PrismaCustomerRepository({ prisma, mapper: new CustomerMapper() })`.
 * Die Anleitung steht in ../README.md.
 */
export class PrismaRepositories extends Repositories {
  #prisma;

  /** @param {{ prisma: import('../../generated/prisma/client.ts').PrismaClient }} dependencies */
  constructor({ prisma }) {
    super();
    this.#prisma = prisma;
  }

  /**
   * Prüft, ob die Datenbank eingerichtet ist, nicht ob sie aktuell ist.
   * Fehlt nach einem `git pull` eine neue Migration, meldet sie trotzdem true.
   * Dagegen hilft `npm run db:setup`.
   */
  async isAvailable() {
    try {
      // Die Tabelle der Migrationen fehlt, solange `npm run db:setup` nicht gelaufen ist.
      await this.#prisma.$queryRaw`SELECT 1 FROM _prisma_migrations LIMIT 1`;
      return true;
    } catch {
      // Datei fehlt, ist nicht eingerichtet, gesperrt oder unlesbar.
      // Der Aufrufer meldet das, ohne Details zu zeigen (NFR-03).
      return false;
    }
  }

  async close() {
    await this.#prisma.$disconnect();
  }
}

/**
 * Zugang zu den Repositories einer Datenablage.
 *
 * server.js wählt die Umsetzung und übergibt sie der Composition Root (app.js):
 * `PrismaRepositories` im Betrieb, `InMemoryRepositories` in Tests. Eine andere Datenbank braucht nur eine neue
 * Unterklasse. Services und Routen bleiben unverändert.
 *
 * Services erhalten nie dieses Objekt, sondern nur das einzelne Repository,
 * das sie brauchen, zum Beispiel `repositories.customers` (Interface Segregation).
 *
 * Ein Feature-Issue ergänzt hier einen Getter für sein Repository
 * und setzt ihn in allen Unterklassen um. Die Anleitung steht in README.md.
 *
 * Abstrakte Basisklasse.
 */
export class Repositories {
  constructor() {
    if (new.target === Repositories) {
      throw new TypeError('Repositories ist abstrakt. Bitte eine Unterklasse verwenden.');
    }
  }

  /** @returns {import('./UserRepository.js').UserRepository} Ablage der Benutzerkonten */
  get users() {
    throw new Error(`${this.constructor.name} muss users umsetzen.`);
  }

  /** @returns {import('./CustomerRepository.js').CustomerRepository} Ablage der Kunden */
  get customers() {
    throw new Error(`${this.constructor.name} muss customers umsetzen.`);
  }

  /** @returns {import('./ProjectRepository.js').ProjectRepository} Ablage der Projekte */
  get projects() {
    throw new Error(`${this.constructor.name} muss projects umsetzen.`);
  }

  /** @returns {import('./TimeEntryRepository.js').TimeEntryRepository} Ablage der Zeiteinträge */
  get timeEntries() {
    throw new Error(`${this.constructor.name} muss timeEntries umsetzen.`);
  }

  /** @returns {Promise<boolean>} true, wenn die Datenablage Anfragen beantwortet */
  async isAvailable() {
    throw new Error(`${this.constructor.name} muss isAvailable() umsetzen.`);
  }

  /** Gibt die Verbindung frei. Danach ist kein Zugriff mehr möglich. */
  async close() {
    throw new Error(`${this.constructor.name} muss close() umsetzen.`);
  }
}

import { Repositories } from './Repositories.js';
import { InMemoryProjectRepository } from './projects/InMemoryProjectRepository.js';
import { InMemoryTimeEntryRepository } from './timeEntries/InMemoryTimeEntryRepository.js';

/**
 * Datenablage im Arbeitsspeicher für Unit-Tests und Integrationstests der API.
 * Sie braucht keine Datenbank (NFR-11). Beim Beenden gehen alle Daten verloren.
 */
export class InMemoryRepositories extends Repositories {
  #projects = new InMemoryProjectRepository({
    hasOpenEntry: (userId, projectId) => this.#timeEntries.hasOpenEntry(userId, projectId),
  });

  #timeEntries = new InMemoryTimeEntryRepository({
    findProject: (userId, projectId) => this.#projects.findById(userId, projectId),
  });

  get projects() { return this.#projects; }
  get timeEntries() { return this.#timeEntries; }

  async isAvailable() {
    return true;
  }

  async close() {
    // Es gibt keine Verbindung, die freizugeben wäre.
  }
}

import { Repositories } from './Repositories.js';
import { InMemoryUserRepository } from './InMemoryUserRepository.js';

/**
 * Datenablage im Arbeitsspeicher für Unit-Tests und Integrationstests der API.
 * Sie braucht keine Datenbank (NFR-11). Beim Beenden gehen alle Daten verloren.
 */
export class InMemoryRepositories extends Repositories {
  #users = new InMemoryUserRepository();

  get users() {
    return this.#users;
  }

  async isAvailable() {
    return true;
  }

  async close() {
    // Es gibt keine Verbindung, die freizugeben wäre.
  }
}
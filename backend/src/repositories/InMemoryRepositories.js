import { Repositories } from './Repositories.js';
import { InMemoryUserRepository } from './InMemoryUserRepository.js';
import { InMemoryCustomerRepository } from './InMemoryCustomerRepository.js';

/**
 * Datenablage im Arbeitsspeicher für Unit-Tests und Integrationstests der API.
 * Sie braucht keine Datenbank (NFR-11). Beim Beenden gehen alle Daten verloren.
 */
export class InMemoryRepositories extends Repositories {
  #users = new InMemoryUserRepository();
  #customers = new InMemoryCustomerRepository();

  get users() {
    return this.#users;
  }

  get customers() {
    return this.#customers;
  }

  async isAvailable() {
    return true;
  }

  async close() {
    // Es gibt keine Verbindung, die freizugeben wäre.
  }
}

import { ProjectCounts } from '../../src/repositories/ProjectCounts.js';

/**
 * Projektzahlen für Tests, solange es keine Projekte gibt (#60).
 * Ein Test legt mit setCount() fest, wie viele Projekte ein Kunde hat.
 */
export class FakeProjectCounts extends ProjectCounts {
  #countsByUser = new Map();

  /**
   * @param {number} userId Benutzer, dem der Kunde gehört
   * @param {number} customerId Kunde
   * @param {number} count Anzahl Projekte
   */
  setCount(userId, customerId, count) {
    if (!this.#countsByUser.has(userId)) {
      this.#countsByUser.set(userId, new Map());
    }
    this.#countsByUser.get(userId).set(customerId, count);
  }

  async byCustomer(userId) {
    if (!this.#countsByUser.has(userId)) {
      return new Map();
    }
    // Eine Kopie, damit der Aufrufer die Zahlen des Tests nicht verändert.
    return new Map(this.#countsByUser.get(userId));
  }
}

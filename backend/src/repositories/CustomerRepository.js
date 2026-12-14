/**
 * Schnittstelle für das Speichern von Kunden (US-05 bis US-09).
 * Services kennen nur diese Klasse, nicht Prisma (NFR-12). Abstrakt.
 *
 * Jede Methode erhält die ID des Benutzers oder einen Kunden mit userId.
 * Kunden eines anderen Benutzers verhalten sich wie nicht vorhanden (FR-01, NFR-06).
 */
export class CustomerRepository {
  constructor() {
    if (new.target === CustomerRepository) {
      throw new TypeError('CustomerRepository ist abstrakt. Bitte eine Unterklasse verwenden.');
    }
  }

  /**
   * Alle Kunden eines Benutzers, ohne feste Reihenfolge. Sortieren ist Sache des Service (AK-08.2).
   * @param {number} userId angemeldeter Benutzer
   * @returns {Promise<Customer[]>}
   */
  async listByUser() {
    throw new Error(`${this.constructor.name} muss listByUser() umsetzen.`);
  }

  /**
   * @param {number} userId angemeldeter Benutzer
   * @param {number} customerId gesuchter Kunde
   * @returns {Promise<Customer | null>} null, wenn der Kunde fehlt oder einem anderen Benutzer gehört
   */
  async findById() {
    throw new Error(`${this.constructor.name} muss findById() umsetzen.`);
  }

  /**
   * Speichert einen neuen Kunden und vergibt eine ID.
   * @param {Customer} customer Kunde ohne ID
   * @returns {Promise<Customer>} derselbe Kunde mit ID
   */
  async create() {
    throw new Error(`${this.constructor.name} muss create() umsetzen.`);
  }

  /**
   * Speichert die Änderungen an einem bestehenden Kunden (US-07). Die Art ändert sich dabei nie (AK-07.3).
   * @param {Customer} customer Kunde mit ID
   * @returns {Promise<Customer | null>} der gespeicherte Kunde, null wenn er fehlt oder einem anderen Benutzer gehört
   */
  async update() {
    throw new Error(`${this.constructor.name} muss update() umsetzen.`);
  }

  /**
   * Löscht einen Kunden (US-09). Ob er Projekte hat (FR-10), prüft der Service vorher.
   * @param {number} userId angemeldeter Benutzer
   * @param {number} customerId zu löschender Kunde
   * @returns {Promise<boolean>} true, wenn ein Kunde gelöscht wurde
   */
  async delete() {
    throw new Error(`${this.constructor.name} muss delete() umsetzen.`);
  }
}

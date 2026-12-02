/**
 * Schnittstelle für das Speichern von Benutzern.
 * Services kennen nur diese Klasse, nicht Prisma (NFR-12). Abstrakt.
 */
export class UserRepository {
  constructor() {
    if (new.target === UserRepository) {
      throw new TypeError('UserRepository ist abstrakt. Bitte eine Unterklasse verwenden.');
    }
  }

  /**
   * Sucht einen Benutzer über seinen Benutzernamen.
   * @param {Username} username
   * @returns {Promise<User | null>}
   */
  async findByUsername() {
    throw new Error(`${this.constructor.name} muss findByUsername() umsetzen.`);
  }

  /**
   * Speichert einen neuen Benutzer und vergibt eine ID.
   *
   * Der Benutzername ist eindeutig (FR-02). Ist er schon vergeben, wird nichts gespeichert.
   * Diese Prüfung geschieht beim Speichern selbst und hängt nicht von einer vorherigen Abfrage ab.
   * Sonst kämen zwei gleichzeitige Registrierungen beide durch.
   * Eine Datenbank setzt das mit einem Unique-Index um.
   *
   * @param {User} user Benutzer ohne ID
   * @returns {Promise<User>} derselbe Benutzer mit ID
   * @throws {UsernameAlreadyTakenError} wenn der Benutzername schon vergeben ist
   */
  async create() {
    throw new Error(`${this.constructor.name} muss create() umsetzen.`);
  }
}
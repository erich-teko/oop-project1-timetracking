/**
 * Schnittstelle für das Speichern von Benutzern.
 * Services kennen nur diese Klasse, nicht Prisma (NFR-12). Abstrakt.
 */
export class UserRepository {
	constructor() {
		if (new.target === UserRepository) {
			throw new TypeError(
				"UserRepository ist abstrakt. Bitte eine Unterklasse verwenden."
			);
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
   * @param {User} user Benutzer ohne ID
   * @returns {Promise<User>} derselbe Benutzer mit ID
   */
	async create() {
		throw new Error(`${this.constructor.name} muss create() umsetzen.`);
	}
}
/** Erzeugt und prüft Passwort-Hashes (NFR-04). Abstrakt. */
export class PasswordHasher {
	constructor() {
		if (new.target === PasswordHasher) {
			throw new TypeError('PasswordHasher ist abstrakt und kann nicht direkt erzeugt werden.');
		}
	}
	/**
	 * @param {string} password
	 * @returns {Promise<string>} Hash
	 */
	async hash() {
		throw new Error(`${this.constructor.name} muss hash() umsetzen.`);
	}

	/**
	 * @param {string} password
	 * @param {string} passwordHash
	 * @returns {Promise<boolean>}
	 */
	async verify() {
		throw new Error(`${this.constructor.name} muss verify() umsetzen.`);
	}
}
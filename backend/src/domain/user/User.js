import { ValidationError } from '../errors/ValidationError.js';
import { Username } from './Username.js';

/** Benutzerkonto. Kennt nur den Passwort-Hash, nie das Passwort (NFR-04). */
export class User {
	#id;
	#username;
	#passwordHash;

	constructor({ id, username, passwordHash }) {
		if (!(username instanceof Username)) {
			throw new ValidationError('Bitte einen Benutzernamen eingeben.', { field: 'username' });
		}

		if (typeof passwordHash !== 'string' || passwordHash.length === 0) {
			throw new ValidationError('Das Passwort fehlt.', { field: 'password' });
		}

		this.#id = id;
		this.#username = username;
		this.#passwordHash = passwordHash;
	}

	get id() {
		return this.#id;
	}

	get username() {
		return this.#username;
	}

	get passwordHash() {
		return this.#passwordHash;
	}
}

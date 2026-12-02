import bcrypt from 'bcryptjs';
import { PasswordHasher } from './PasswordHasher.js';

const MIN_COST_FACTOR = 10;
const DEFAULT_COST_FACTOR = 12;

/** Erzeugt und prüft Passwort-Hashes mit bcrypt (NFR-04). */
export class BcryptPasswordHasher extends PasswordHasher {
	#costFactor;

	constructor({ costFactor = DEFAULT_COST_FACTOR } = {}) {
		super();

		if (costFactor < MIN_COST_FACTOR) {
			throw new RangeError(`Der Kostenfaktor muss mindestens ${MIN_COST_FACTOR} sein (NFR-04).`);
		}

		this.#costFactor = costFactor;
	}

	async hash(password) {
		return await bcrypt.hash(password, this.#costFactor);
	}

	async verify(password, passwordHash) {
		return await bcrypt.compare(password, passwordHash);
	}
}

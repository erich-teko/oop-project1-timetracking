import { UserRepository } from './UserRepository.js';
import { User } from '../domain/user/User.js';

/** Hält Benutzer im Speicher. Für Tests ohne Datenbank. */
export class InMemoryUserRepository extends UserRepository {
	#users = new Map();
	#nextId = 1;

	async findByUsername(username) {
		const found = this.#users.get(username.value);
		if (found === undefined) {
			return null;
		}
		return found;
	}

	async create(user) {
		const saved = new User({ id: this.#nextId, username: user.username, passwordHash: user.passwordHash });
		this.#nextId += 1;
		this.#users.set(saved.username.value, saved);
		return saved;
	}
}

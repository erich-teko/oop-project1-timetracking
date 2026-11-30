import { Username } from '../domain/user/Username.js';
import { User } from '../domain/user/User.js';
import { BusinessRuleError } from '../domain/errors/BusinessRuleError.js';

/** Legt ein neues Benutzerkonto an (US-01). */
export class RegistrationService {
	#userRepository;
	#passwordPolicy;
	#passwordHasher;

	constructor({ userRepository, passwordPolicy, passwordHasher }) {
		this.#userRepository = userRepository;
		this.#passwordPolicy = passwordPolicy;
		this.#passwordHasher = passwordHasher;
	}

	async register({ username, password }) {
		const name = new Username(username);
		this.#passwordPolicy.validate(password, name);

		const existing = await this.#userRepository.findByUsername(name);
		if (existing !== null) {
			throw new BusinessRuleError("Benutzername bereits vergeben");
		}

		const passwordHash = await this.#passwordHasher.hash(password);
		const user = new User({ username: name, passwordHash });
		return await this.#userRepository.create(user);
	}
}

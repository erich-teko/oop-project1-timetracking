import { Username } from '../domain/user/Username.js';
import { ValidationError } from '../domain/errors/ValidationError.js';
import { AuthenticationError } from '../domain/errors/AuthenticationError.js';

const INVALID_CREDENTIALS = 'Benutzername oder Passwort falsch';
const TOO_MANY_ATTEMPTS = 'Zu viele Fehlversuche. Bitte später erneut versuchen.';

/** Meldet einen Benutzer an (US-02) und sperrt nach Fehlversuchen (FR-06). */
export class LoginService {
	#userRepository;
	#passwordHasher;
	#loginThrottle;

	constructor({ userRepository, passwordHasher, loginThrottle }) {
		this.#userRepository = userRepository;
		this.#passwordHasher = passwordHasher;
		this.#loginThrottle = loginThrottle;
	}

	async login({ username, password }) {
		const key = this.#toThrottleKey(username);
		if (this.#loginThrottle.isLocked(key)) {
			throw new AuthenticationError(TOO_MANY_ATTEMPTS);
		}

		const user = await this.#findUser(username);
		const passwordMatches = await this.#checkPassword(user, password);
		if (!passwordMatches) {
			this.#loginThrottle.recordFailure(key);
			throw new AuthenticationError(INVALID_CREDENTIALS);
		}

		this.#loginThrottle.recordSuccess(key);
		return user;
	}

	#toThrottleKey(username) {
		if (typeof username !== 'string') {
			return '';
		}
		return username.toLowerCase();
	}

	async #findUser(username) {
		try {
			return await this.#userRepository.findByUsername(new Username(username));
		} catch (error) {
			if (error instanceof ValidationError) {
				return null;
			}
			throw error;
		}
	}

	async #checkPassword(user, password) {
		if (typeof password !== 'string') {
			return false;
		}
		if (user === null) {
			await this.#passwordHasher.hash(password);
			return false;
		}
		return this.#passwordHasher.verify(password, user.passwordHash);
	}
}
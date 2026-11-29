const MILLISECONDS_PER_MINUTE = 60 * 1000;
const MAX_FAILURES = 5;
const FAILURE_WINDOW_MS = 15 * MILLISECONDS_PER_MINUTE;
const LOCK_DURATION_MS = 15 * MILLISECONDS_PER_MINUTE;

/**
 * Sperrt die Anmeldung nach zu vielen Fehlversuchen (FR-06).
 * Die Zähler liegen im Speicher und gehen beim Neustart verloren (A-09).
 */
export class LoginThrottle {
	#clock;
	#failures = new Map();
	#lockedUntil = new Map();

	constructor({ clock }) {
		this.#clock = clock;
	}

	isLocked(username) {
		const lockEnd = this.#lockedUntil.get(username);
		if (lockEnd === undefined) {
			return false;
		}

		return this.#clock.now().getTime() < lockEnd;
	}

	recordFailure(username) {
		const now = this.#clock.now().getTime();
		let recent;
		if (this.#failures.get(username) === undefined) {
			recent = [];
		} else {
			recent = this.#failures.get(username).filter(
				(timestamp) => now - timestamp < FAILURE_WINDOW_MS,
			);
		}

		recent.push(now);
		this.#failures.set(username, recent);

		if (recent.length >= MAX_FAILURES) {
			this.#lockedUntil.set(username, now + LOCK_DURATION_MS);
		}
	}

	recordSuccess(username) {
		this.#failures.delete(username);
		this.#lockedUntil.delete(username);
	}
}
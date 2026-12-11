import { ValidationError } from '../errors/ValidationError.js';

const MIN_LENGTH = 3;
const MAX_LENGTH = 30;
const ALLOWED_PATTERN = /^[a-z0-9._-]+$/;
const FIELD = 'username';

/**
 * Benutzername als Wertobjekt, wird in Kleinbuchstaben gespeichert (FR-02)
 * und nach FR-03 geprüft.
 */
export class Username {
	#value;

	constructor(value) {
		if (typeof value !== 'string') {
			throw new ValidationError('Bitte einen Benutzernamen eingeben.', { field: FIELD });
		}

		const normalized = value.toLowerCase();

		if (normalized.length < MIN_LENGTH || normalized.length > MAX_LENGTH) {
			throw new ValidationError(`Der Benutzername muss ${MIN_LENGTH} bis ${MAX_LENGTH} Zeichen lang sein.`, { field: FIELD });
		}

		if (!ALLOWED_PATTERN.test(normalized)) {
			throw new ValidationError(
				'Erlaubt sind nur a–z, 0–9, Punkt, Bindestrich und Unterstrich.',
				{ field: FIELD },
			);
		}

		this.#value = normalized;
	}

	get value() {
		return this.#value;
	}

	equals(other) {
		return other instanceof Username && this.#value === other.value;
	}
}

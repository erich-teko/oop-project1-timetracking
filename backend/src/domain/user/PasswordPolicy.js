import { ValidationError } from '../errors/ValidationError.js';

const MIN_LENGTH = 12;
const MAX_LENGTH = 64;
const FIELD = 'password';

/** Prüft Passwörter nach FR-04 und FR-05. */
export class PasswordPolicy {
	#blocklist;

	constructor({ blocklist }) {
		this.#blocklist = new Set(
			blocklist.map((entry) => entry.toLowerCase()),
		);
	}

	validate(password, username) {
		if (typeof password !== 'string') {
			throw new ValidationError('Bitte ein Passwort eingeben.', { field: FIELD });
		}

		if (password.length < MIN_LENGTH || password.length > MAX_LENGTH) {
			throw new ValidationError(`Das Passwort muss ${MIN_LENGTH} bis ${MAX_LENGTH} Zeichen lang sein.`, { field: FIELD });
		}

		const lower = password.toLowerCase();

		if (this.#blocklist.has(lower)) {
			throw new ValidationError('Dieses Passwort ist zu häufig. Bitte ein anderes wählen.', { field: FIELD });
		}

		if (lower.includes(username.value.toLowerCase())) {
			throw new ValidationError('Das Passwort darf den Benutzernamen nicht enthalten.', { field: FIELD });
		}
        const distinctCharacters = new Set(lower);
		if (distinctCharacters.size === 1) {
			throw new ValidationError('Das Passwort darf nicht aus einem einzigen wiederholten Zeichen bestehen.', { field: FIELD });
		}
	}
}

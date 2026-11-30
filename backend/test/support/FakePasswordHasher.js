import { PasswordHasher } from "../../src/services/security/PasswordHasher.js";

/** Hasher für Tests. Schnell und vorhersehbar, nicht sicher. */
export class FakePasswordHasher extends PasswordHasher {
	async hash(password) {
		return 'hashed:' + password;
	}

	async verify(password, passwordHash) {
		return passwordHash === 'hashed:' + password;
	}
}

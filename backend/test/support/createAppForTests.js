import { createApp } from '../../src/app.js'
import { FakePasswordHasher } from './FakePasswordHasher.js'

/** Nur für Tests. */
export const TEST_TOKEN_SECRET = 'test-geheimnis-mit-mindestens-32-zeichen';

/**
 * Erzeugt die App mit Einstellungen für Tests.
 * Der schnelle FakePasswordHasher ersetzt bcrypt.
 * Einzelne Abhängigkeiten lassen sich überschreiben, zum Beispiel die Clock.
 */
export function createAppForTests(overrides = {}) {
	return createApp({
		tokenSecret: TEST_TOKEN_SECRET,
		passwordBlocklist: ['passwort1234'],
		passwordHasher: new FakePasswordHasher(),
		...overrides,
	});
}
